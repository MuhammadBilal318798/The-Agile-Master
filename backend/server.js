require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

const app = express();
const server = require('node:http').createServer(app);
const retrospectives = require('./routes/retrospectives');

// Connect DB
const sprints = require('./routes/sprints');

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/retrospectives', retrospectives);
app.use('/api/sprints', sprints);
app.use('/api/auth', require('./routes/auth'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/backlog', require('./routes/backlog'));

app.get('/', (req, res) => {
  res.send('The Agile Master API is running...');
});

const PORT = process.env.PORT || 5000;
connectDB()
  .then(sprints.schedule)
  .then(() => retrospectives.attach(server))
  .then(() => server.listen(PORT, () => console.log(`Server running on port ${PORT}`)));
