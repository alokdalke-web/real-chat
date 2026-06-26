import User from '../models/User.js';

// @desc    Get all users for sidebar or search
// @route   GET /api/users
// @access  Private
export const getUsers = async (req, res) => {
  try {
    const loggedInUserId = req.user._id;
    const { search } = req.query;

    let query = { _id: { $ne: loggedInUserId } };

    if (search) {
      query.username = { $regex: search, $options: 'i' };
    }

    const filteredUsers = await User.find(query).select('-password');
    res.json(filteredUsers);
  } catch (error) {
    console.error(`getUsers Error: ${error.message}`);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Update user profile
// @route   PATCH /api/users/profile
// @access  Private
export const updateProfile = async (req, res) => {
  try {
    const userId = req.user._id;
    const { username, profilePic, bio } = req.body;

    if (!username || username.trim().length < 2) {
      return res.status(400).json({ message: 'Username must be at least 2 characters' });
    }

    // Check if username already exists (excluding current user)
    const existingUser = await User.findOne({ username: username.trim(), _id: { $ne: userId } });
    if (existingUser) {
      return res.status(400).json({ message: 'Username already taken' });
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        username: username.trim(),
        profilePic: profilePic || undefined,
        bio: bio !== undefined ? bio.trim() : undefined,
      },
      { new: true, runValidators: true }
    ).select('-password');

    res.json(updatedUser);
  } catch (error) {
    console.error(`updateProfile Error: ${error.message}`);
    res.status(500).json({ message: 'Server Error' });
  }
};
