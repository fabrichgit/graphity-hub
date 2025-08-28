import express from 'express';
import cors from 'cors';
import { PrismaClient } from '@prisma/client';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import { Server } from 'socket.io';

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
  }
});

io.on("connection", (socket) => {
  console.log("Nouvelle connexion :", socket.id);
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Routes

// Users
app.get('/api/users', async (req, res) => {
  try {
    const users = await prisma.user.findMany();
    res.json(users);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/users', async (req, res) => {
  try {
    const { name, whatsapp, image } = req.body;

    // Check if user already exists
    let user = await prisma.user.findFirst({
      where: { name, whatsapp }
    });

    if (!user) {
      user = await prisma.user.create({
        data: { name, whatsapp, image: image || 'https://api.dicebear.com/9.x/adventurer/svg?seed=' + name }
      });
    }

    res.json(user);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
  }
});

// Topics
app.get('/api/topics', async (req, res) => {
  try {
    const topics = await prisma.topic.findMany({
      include: {
        creator: true,
        voteOptions: {
          include: {
            votes: true,
            comments: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(topics);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/topics/:id', async (req, res) => {
  try {
    const topic = await prisma.topic.findUnique({
      where: { id: req.params.id },
      include: {
        creator: true,
        voteOptions: {
          include: {
            creator: true,
            votes: {
              include: {
                user: true
              }
            },
            comments: {
              include: {
                creator: true
              },
              orderBy: { createdAt: 'desc' }
            }
          }
        }
      }
    });

    if (!topic) {
      return res.status(404).json({ error: 'Topic not found' });
    }

    res.json(topic);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/topics', async (req, res) => {
  try {
    const { title, description, context, createdBy } = req.body;
    const topic = await prisma.topic.create({
      data: {
        title,
        description,
        context,
        createdBy
      },
      include: {
        creator: true,
        voteOptions: {
          include: {
            votes: true,
            comments: true
          }
        }
      },
    });

    // 🔥 Lancer un événement socket.io
    io.emit("topic:created", topic);

    res.json(topic);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
  }
});

// Vote Options
app.post('/api/vote-options', async (req, res) => {
  try {
    const { label, topicId, createdBy } = req.body;
    const voteOption = await prisma.voteOption.create({
      data: {
        label,
        topicId,
        createdBy
      },
      include: {
        creator: true,
        votes: {
          include: {
            user: true
          }
        },
        comments: {
          include: {
            creator: true
          },
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    io.emit("voteOption:created", voteOption);

    res.json(voteOption);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
  }
});


// Votes
app.post('/api/votes', async (req, res) => {
  try {
    const { voteOptionId, userId, type } = req.body;

    await prisma.voteUser.deleteMany({
      where: { voteOptionId, userId }
    });

    const vote = await prisma.voteUser.create({
      data: {
        voteOptionId,
        userId,
        type
      },
      include: { user: true }
    });

    io.emit("vote:created", vote);

    res.json(vote);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
  }
});


// Comments
app.post('/api/comments', async (req, res) => {
  try {
    const { voteId, message, createdBy } = req.body;
    const comment = await prisma.comment.create({
      data: {
        voteId,
        message,
        createdBy
      },
      include: {
        creator: true
      }
    });

    io.emit("comment:created", comment);

    res.json(comment);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
  }
});


// Default predefined users
app.get('/api/predefined-users', (req, res) => {
  const predefinedUsers = [
    { name: "+2347037437412", whatsapp: "+2347037437412", image: "https://media-jnb2-1.cdn.whatsapp.net/v/t61.24694-24/505264084_24431055679825918_6343255123760373651_n.jpg?ccb=11-4&oh=01_Q5Aa2QELVVD-k1fC6XFgbCrZTXQB3OJuH5nL22k3TY__zzaIjQ&oe=68BBD070&_nc_sid=5e03e0&_nc_cat=106" },
    { name: "Ezgraphix Academy", whatsapp: "+2347026644970", image: "https://media-jnb2-1.cdn.whatsapp.net/v/t61.24694-24/516520962_775012251599358_9084915146278415820_n.jpg?ccb=11-4&oh=01_Q5Aa2QGuFQNRjKcbKLMjKGr1hsI-virSsv5XTGkDOC0jQBQlmg&oe=68BBD315&_nc_sid=5e03e0&_nc_cat=108" },
    { name: "Ábdûl Sømød", whatsapp: "+2347018365475", image: "https://media-jnb2-1.cdn.whatsapp.net/v/t61.24694-24/491870603_1449711186347828_1394281093428737886_n.jpg?ccb=11-4&oh=01_Q5Aa2QHWMaZHUrui0Ak19oM__NZkhhn3vfcye5xYR0j6Tb6GKg&oe=68BBE78A&_nc_sid=5e03e0&_nc_cat=103" },
    { name: "Fabrich", whatsapp: "+261382397168", image: "https://media-jnb2-1.cdn.whatsapp.net/v/t61.24694-24/485469609_1226607185470528_477798833721073605_n.jpg?ccb=11-4&oh=01_Q5Aa2QHAq6ICxbJdBeCQEW5cOFI5zw4CieMVeWxu7mGoO-t4fA&oe=68BBF46F&_nc_sid=5e03e0&_nc_cat=106" },
  ];
  res.json(predefinedUsers);
});

// Serve HTML pages
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.get('/home', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/home.html'));
});

app.get('/topic/:id', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/topic.html'));
});

httpServer.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit();
});