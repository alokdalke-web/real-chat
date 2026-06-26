import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from './models/User.js';
import Message from './models/Message.js';
import Conversation from './models/Conversation.js';

dotenv.config();

const usersData = [
  {
    username: 'Alice Smith',
    email: 'alice@example.com',
    password: 'password123',
    profilePic: 'https://avatar.iran.liara.run/public/girl?username=Alice',
  },
  {
    username: 'Bob Johnson',
    email: 'bob@example.com',
    password: 'password123',
    profilePic: 'https://avatar.iran.liara.run/public/boy?username=Bob',
  },
  {
    username: 'Charlie Brown',
    email: 'charlie@example.com',
    password: 'password123',
    profilePic: 'https://avatar.iran.liara.run/public/boy?username=Charlie',
  },
  {
    username: 'Diana Prince',
    email: 'diana@example.com',
    password: 'password123',
    profilePic: 'https://avatar.iran.liara.run/public/girl?username=Diana',
  },
];

const seedDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected for seeding...');

    // Clear existing data
    await User.deleteMany({});
    await Message.deleteMany({});
    await Conversation.deleteMany({});
    console.log('Existing database cleared!');

    // Create users (pre-save hook will hash passwords)
    const users = [];
    for (const userData of usersData) {
      const user = new User(userData);
      await user.save();
      users.push(user);
    }
    console.log(`${users.length} Users seeded successfully!`);

    // Create some initial conversations and messages between Alice and Bob
    const alice = users[0];
    const bob = users[1];

    const conversation = await Conversation.create({
      participants: [alice._id, bob._id],
    });

    const messages = [
      {
        senderId: alice._id,
        receiverId: bob._id,
        conversationId: conversation._id,
        messageText: 'Hey Bob! Welcome to our new chat application!',
      },
      {
        senderId: bob._id,
        receiverId: alice._id,
        conversationId: conversation._id,
        messageText: 'Wow Alice, this real-time interface is incredibly fast and looks stunning!',
      },
      {
        senderId: alice._id,
        receiverId: bob._id,
        conversationId: conversation._id,
        messageText: 'Absolutely. It uses Node, Socket.IO, Mongoose, and TailwindCSS under the hood.',
      },
    ];

    const savedMessages = [];
    for (const msg of messages) {
      const message = new Message(msg);
      await message.save();
      savedMessages.push(message);
    }

    // Set last message pointer
    conversation.lastMessage = savedMessages[savedMessages.length - 1]._id;
    await conversation.save();

    console.log('Mock conversations and messages seeded!');
    console.log('Seeding complete. Press Ctrl+C to exit.');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
};

seedDB();
