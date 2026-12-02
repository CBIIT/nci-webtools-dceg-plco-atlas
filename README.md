# nci-webtools-dceg-plco-atlas


### Getting Started

#### Install Dependencies
```bash
(cd server && npm install)
(cd client && npm ci)
```

#### Create Configuration File
```bash
cd server
cp config.example.json config.json
# Update config.json with properties specific to your environment
```

#### Start Server
```bash
cd server
npm start
# Server runs on port 9000 by default
```

#### Start Client
```bash
cd client
npm start
# Client runs on port 3000 by default
```
