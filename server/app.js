import express from 'express';
import cors from 'cors';
import { PrismaClient } from '@prisma/client';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;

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
    const { name, whatsapp } = req.body;
    
    // Check if user already exists
    let user = await prisma.user.findFirst({
      where: { name, whatsapp }
    });
    
    if (!user) {
      user = await prisma.user.create({
        data: { name, whatsapp }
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
        creator: true
      }
    });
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
        votes: true
      }
    });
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
    
    // Delete existing vote if any
    await prisma.voteUser.deleteMany({
      where: {
        voteOptionId,
        userId
      }
    });
    
    // Create new vote
    const vote = await prisma.voteUser.create({
      data: {
        voteOptionId,
        userId,
        type
      },
      include: {
        user: true
      }
    });
    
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
    res.json(comment);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
  }
});

// Default predefined users
app.get('/api/predefined-users', (req, res) => {
  const predefinedUsers = [
    { name: "+2347037437412", whatsapp: "+2347037437412" },
    { name: "Ezgraphix Academy", whatsapp: "+2347026644970" },
    { name: "Ábdûl Sømød", whatsapp: "+2347018365475" },
    { name: "Fabrich", whatsapp: "+261382397168" }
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

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit();
});