const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Organization = require('../models/Organization');
const auth = require('../middleware/auth');

// Allowed specializations for Developers
const DEVELOPER_SKILLS = [
  'Frontend Developer',
  'Backend Developer',
  'Full-Stack Developer',
  'Mobile App Developer',
  'UI/UX Designer',
  'QA / Software Tester',
  'DevOps Engineer',
  'Database Administrator (DBA)',
  'Data / AI Engineer',
  'Technical Writer'
];

// Helper to generate 6-character random Join Code
const generateJoinCode = (orgName) => {
  const prefix = orgName.substring(0, 3).toUpperCase().replace(/[^A-Z]/g, 'ORG');
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
};

// 1. REGISTER PRODUCT OWNER & CREATE ORGANIZATION
router.post('/register-owner', async (req, res) => {
  try {
    const { name, email, password, orgName } = req.body;

    const userExists = await User.findOne({ email });
    if (userExists) return res.status(400).json({ message: 'Email already registered' });

    // Create User as Product Owner (Automatically active)
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new User({
      name,
      email,
      password: hashedPassword,
      role: 'Product Owner',
      status: 'active'
    });
    await newUser.save();

    // Create Organization
    const joinCode = generateJoinCode(orgName);
    const newOrg = new Organization({
      name: orgName,
      joinCode,
      ownerId: newUser._id
    });
    await newOrg.save();

    // Link user to org
    newUser.organizationId = newOrg._id;
    await newUser.save();

    const token = jwt.sign({ id: newUser._id, role: newUser.role, orgId: newOrg._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
      token,
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        status: newUser.status,
        isOrgOwner: true,
        orgName: newOrg.name,
        joinCode: newOrg.joinCode
      },
      organization: { name: newOrg.name, joinCode: newOrg.joinCode }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. REGISTER TEAM MEMBER (Dev / Scrum Master / Product Owner) WITH JOIN CODE
router.post('/register-member', async (req, res) => {
  try {
    const { name, email, password, role, joinCode, skills } = req.body;

    if (!['Scrum Master', 'Developer', 'Product Owner'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role for team member' });
    }

    const org = await Organization.findOne({ joinCode });
    if (!org) return res.status(400).json({ message: 'Invalid Join Code! Please ask your Product Owner.' });

    const userExists = await User.findOne({ email });
    if (userExists) return res.status(400).json({ message: 'Email already registered' });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Filter and deduplicate valid skills for Developer role only
    const validSkills =
      role === 'Developer' && Array.isArray(skills)
        ? [...new Set(skills.filter((skill) => DEVELOPER_SKILLS.includes(skill)))]
        : [];

    const newUser = new User({
      name,
      email,
      password: hashedPassword,
      role,
      skills: validSkills,
      organizationId: org._id,
      status: 'pending' // Needs Organization Owner approval
    });
    await newUser.save();

    res.status(201).json({
      message: 'Registration successful! Waiting for Product Owner approval.',
      status: 'pending'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. LOGIN
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).populate('organizationId');
    if (!user) return res.status(400).json({ message: 'Invalid credentials' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid credentials' });

    if (user.status === 'pending') {
      return res.status(403).json({ message: 'Your account is pending approval from the Product Owner.' });
    }

    const isOrgOwner = Boolean(
      user.organizationId?.ownerId &&
      user.organizationId.ownerId.toString() === user._id.toString()
    );

    const token = jwt.sign({ id: user._id, role: user.role, orgId: user.organizationId?._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        isOrgOwner,
        orgName: user.organizationId?.name,
        ...(isOrgOwner ? { joinCode: user.organizationId?.joinCode } : {})
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. GET PENDING MEMBERS (For Organization Owner only)
router.get('/pending-members', auth, async (req, res) => {
  try {
    const org = await Organization.findById(req.user.orgId);
    if (!org || org.ownerId?.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied. Organization Owner only.' });
    }
    const members = await User.find({ organizationId: req.user.orgId, status: 'pending' }).select('-password');
    res.json(members);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. APPROVE MEMBER (For Organization Owner only)
router.put('/approve-member/:id', auth, async (req, res) => {
  try {
    const org = await Organization.findById(req.user.orgId);
    if (!org || org.ownerId?.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied. Organization Owner only.' });
    }
    const member = await User.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.user.orgId },
      { status: 'active' },
      { new: true }
    );
    if (!member) return res.status(404).json({ message: 'Member not found in your organization' });

    res.json({ message: `${member.name} has been approved successfully!` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;