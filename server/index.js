const dotenv = require('dotenv');
const express = require('express');
const cors = require('cors'); 
const connectDB = require('./config/db'); 
const authRoutes = require('./routes/authRoutes');
const bugRoutes = require('./routes/bugRoutes');

// Load environment variables
dotenv.config();

// Connect to MongoDB
connectDB(); // 2. Call the connection function

const app = express();
const PORT = process.env.PORT || 5000;
app.use(express.json({ limit: '50mb' }));
app.use(cors()); 

// Middleware to parse incoming JSON data
app.use(express.json());
app.use('/api/auth', authRoutes); 
app.use('/api/bugs', bugRoutes);

// A simple test route
app.get('/', (req, res) => {
    res.send('Hello from Squash Bugs API!');
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});