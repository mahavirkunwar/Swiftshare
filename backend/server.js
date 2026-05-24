const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const multer = require('multer');
const path = require('path');
const os = require('os');
const fs = require('fs');
const qrcode = require('qrcode');
const { exec } = require('child_process');
const archiver = require('archiver');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
	cors: {
		origin: '*',
		methods: ['GET', 'POST']
	}
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Create uploads directory in User's Downloads folder
const uploadsDir = path.join(os.homedir(), 'Downloads', 'SwiftShare');
if (!fs.existsSync(uploadsDir)) {
	fs.mkdirSync(uploadsDir, { recursive: true });
}

// Setup multer for file uploads
const storage = multer.diskStorage({
	destination: function (req, file, cb) {
		let finalDir = uploadsDir;
		
		// Parse relative paths if provided
		if (req.body.paths) {
			try {
				const pathsMap = JSON.parse(req.body.paths);
				const relativePath = pathsMap[file.originalname];
				
				if (relativePath) {
					// relativePath might look like "MyFolder/Photos/image.jpg"
					// We only want the directory part: "MyFolder/Photos"
					const folderPath = path.dirname(relativePath);
					finalDir = path.join(uploadsDir, folderPath);
					
					if (!fs.existsSync(finalDir)) {
						fs.mkdirSync(finalDir, { recursive: true });
					}
				}
			} catch (err) {
				console.error("Failed to parse paths mapping", err);
			}
		}
		
		cb(null, finalDir)
	},
	filename: function (req, file, cb) {
		const shouldOverwrite = req.body.overwrite === 'true';
		let finalName = file.originalname;
		let finalDir = uploadsDir;
		
		if (req.body.paths) {
			try {
				const pathsMap = JSON.parse(req.body.paths);
				const relativePath = pathsMap[file.originalname];
				if (relativePath) finalDir = path.join(uploadsDir, path.dirname(relativePath));
			} catch(e) {}
		}
		
		if (!shouldOverwrite) {
			let ext = path.extname(file.originalname);
			let basename = path.basename(file.originalname, ext);
			let counter = 1;
			while (fs.existsSync(path.join(finalDir, finalName))) {
				finalName = `${basename} (${counter})${ext}`;
				counter++;
			}
		}
		cb(null, finalName);
	}
});
const upload = multer({ storage: storage });

function getLocalIP() {
	const interfaces = os.networkInterfaces();
	for (const name of Object.keys(interfaces)) {
		for (const iface of interfaces[name]) {
			if (iface.family === 'IPv4' && !iface.internal) {
				return iface.address;
			}
		}
	}
	return 'localhost';
}

const PORT = 4000;
const IP = getLocalIP();

// Generate QR code for the frontend
app.get('/api/info', async (req, res) => {
	// Both frontend and backend are served from PORT in Electron mode
	const frontendUrl = `http://${IP}:${PORT}`;
	try {
		const qrCodeDataUrl = await qrcode.toDataURL(frontendUrl);
		res.json({
			ip: IP,
			port: PORT,
			frontendUrl,
			qrCode: qrCodeDataUrl
		});
	} catch (err) {
		res.status(500).json({ error: 'Failed to generate QR code' });
	}
});

// File upload endpoint
app.post('/api/upload', upload.array('files'), (req, res) => {
	if (!req.files || req.files.length === 0) {
		return res.status(400).send('No files uploaded.');
	}

	// Notify clients that files were received
	const fileInfos = req.files.map(f => ({
		originalName: f.originalname,
		filename: f.filename,
		size: f.size,
		mimetype: f.mimetype,
		downloadUrl: `http://${IP}:${PORT}/api/download/${encodeURIComponent(f.filename)}`,
		timestamp: Date.now()
	}));

	io.emit('files-received', fileInfos);
	res.json({ success: true, files: fileInfos });
});

// File download endpoint
app.get('/api/download/:filename', (req, res) => {
	const filename = req.params.filename;
	const filePath = path.join(uploadsDir, filename);
	
	if (fs.existsSync(filePath)) {
		res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
		res.setHeader('Content-Type', 'application/octet-stream');
		const fileStream = fs.createReadStream(filePath);
		fileStream.pipe(res);
	} else {
		res.status(404).send('File not found');
	}
});

// Download all files as a ZIP
app.get('/api/download-all', (req, res) => {
	if (!fs.existsSync(uploadsDir) || fs.readdirSync(uploadsDir).length === 0) {
		return res.status(404).send('No files to download');
	}

	res.setHeader('Content-Disposition', 'attachment; filename="SwiftShare_Files.zip"');
	res.setHeader('Content-Type', 'application/zip');

	const archive = archiver('zip', {
		zlib: { level: 9 } // Maximum compression
	});

	archive.on('error', function(err) {
		console.error("Archive error:", err);
		res.status(500).send({error: err.message});
	});

	// Pipe archive data to the response
	archive.pipe(res);

	// Append files from the directory, putting them at the root of the archive
	archive.directory(uploadsDir, false);

	// Finalize the archive
	archive.finalize();
});

let lastClearedTime = 0;

// History endpoint
app.get('/api/history', (req, res) => {
	try {
		// Helper to recursively get all files in a directory
		function getAllFiles(dirPath, arrayOfFiles) {
			const files = fs.readdirSync(dirPath);
			arrayOfFiles = arrayOfFiles || [];

			files.forEach(function(file) {
				if (fs.statSync(path.join(dirPath, file)).isDirectory()) {
					arrayOfFiles = getAllFiles(path.join(dirPath, file), arrayOfFiles);
				} else {
					arrayOfFiles.push(path.join(dirPath, file));
				}
			});
			return arrayOfFiles;
		}

		const allFiles = fs.existsSync(uploadsDir) ? getAllFiles(uploadsDir) : [];
		
		const fileInfos = allFiles.map(filePath => {
			const stats = fs.statSync(filePath);
			// Get relative path from uploadsDir
			const relativePath = path.relative(uploadsDir, filePath);
			// Replace Windows backslashes with forward slashes for URL consistency
			const normalizedPath = relativePath.replace(/\\/g, '/');
			
			return {
				originalName: normalizedPath, // Show folder path in name
				filename: normalizedPath,
				size: stats.size,
				mimetype: 'application/octet-stream',
				downloadUrl: `http://${IP}:${PORT}/api/download/${encodeURIComponent(normalizedPath)}`,
				timestamp: stats.mtimeMs
			};
		}).filter(file => file.timestamp >= lastClearedTime); // Filter out cleared files
		
		// Sort by newest first
		fileInfos.sort((a, b) => b.timestamp - a.timestamp);
		res.json({ success: true, files: fileInfos });
	} catch (err) {
		console.error("Failed to read history", err);
		res.status(500).json({ error: 'Failed to read history' });
	}
});

// Clear History endpoint
app.delete('/api/history', (req, res) => {
	try {
		const deleteFiles = req.query.deleteFiles === 'true';

		if (deleteFiles && fs.existsSync(uploadsDir)) {
			// Wipe directory contents physically
			fs.rmSync(uploadsDir, { recursive: true, force: true });
			fs.mkdirSync(uploadsDir, { recursive: true });
			lastClearedTime = Date.now(); // Also reset timer
		} else {
			// Soft clear: just hide existing files from history
			lastClearedTime = Date.now();
		}
		
		// Broadcast to all clients to clear their lists
		io.emit('files-cleared');
		res.json({ success: true });
	} catch (err) {
		console.error("Failed to clear history", err);
		res.status(500).json({ error: 'Failed to clear history' });
	}
});

const localFilesMap = new Map();

// Local file sharing endpoint (PC to Phone without duplicating)
app.post('/api/share-local', (req, res) => {
	const { name, path: filePath, size, type } = req.body;
	
	if (!filePath) return res.status(400).send('No file path provided');

	const fileId = Date.now().toString() + '-' + name;
	localFilesMap.set(fileId, filePath);

	const fileInfos = [{
		originalName: name,
		filename: fileId,
		size: size,
		mimetype: type || 'application/octet-stream',
		downloadUrl: `http://${IP}:${PORT}/api/download-local/${encodeURIComponent(fileId)}`,
		timestamp: Date.now()
	}];

	io.emit('files-received', fileInfos);
	res.json({ success: true, files: fileInfos });
});

// Download local file endpoint
app.get('/api/download-local/:fileId', (req, res) => {
	const fileId = req.params.fileId;
	const filePath = localFilesMap.get(fileId);
	
	if (filePath && fs.existsSync(filePath)) {
		const originalName = fileId.substring(fileId.indexOf('-') + 1);
		res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(originalName)}"`);
		res.setHeader('Content-Type', 'application/octet-stream');
		const fileStream = fs.createReadStream(filePath);
		fileStream.pipe(res);
	} else {
		res.status(404).send('File not found or no longer available on PC');
	}
});

// Open Downloads folder
app.get('/api/open-downloads', (req, res) => {
	let command = '';
	if (os.platform() === 'win32') {
		command = `explorer "${uploadsDir}"`;
	} else if (os.platform() === 'darwin') {
		command = `open "${uploadsDir}"`;
	} else {
		command = `xdg-open "${uploadsDir}"`;
	}
	exec(command, (err) => {
		if (err) {
			console.error('Failed to open downloads', err);
			return res.status(500).json({ success: false });
		}
		res.json({ success: true });
	});
});

let connectedClients = 0;

io.on('connection', (socket) => {
	connectedClients++;
	io.emit('clients-updated', connectedClients);
	console.log('A user connected:', socket.id, '| Total:', connectedClients);
	
	// Send initial count immediately to the new client
	socket.emit('clients-updated', connectedClients);

	socket.on('disconnect', () => {
		connectedClients--;
		io.emit('clients-updated', connectedClients);
		console.log('User disconnected:', socket.id, '| Total:', connectedClients);
	});
});

server.listen(PORT, '0.0.0.0', () => {
	console.log(`DropZone server running at http://${IP}:${PORT}`);
});
