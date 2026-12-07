const crypto = require('crypto');
const mongoose = require('mongoose');
const Organization = require('../models/Organization');
const User = require('../models/User');
const Bug = require('../models/Bug');

const getOrganizationMembers = async (req, res) => {
  try {
    const organization = await Organization.findById(req.user.organizationId).select('name inviteCode');
    if (!organization) {
      return res.status(404).json({ message: 'Workspace not found' });
    }

    const members = await User.find({ organizationId: req.user.organizationId })
      .select('_id name email role createdAt')
      .lean();

    members.sort((a, b) => {
      if (a.role === 'Admin' && b.role !== 'Admin') return -1;
      if (a.role !== 'Admin' && b.role === 'Admin') return 1;
      return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
    });

    const workspace = {
      name: organization.name,
      memberCount: members.length,
    };

    if (req.user.role === 'Admin') {
      workspace.inviteCode = organization.inviteCode;
    }

    return res.json({ workspace, members });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const regenerateInviteCode = async (req, res) => {
  try {
    if (req.user.role !== 'Admin') {
      return res.status(403).json({ message: 'Only admins can regenerate the invite code' });
    }

    let newInviteCode = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = crypto.randomBytes(4).toString('hex').toUpperCase();
      const existingOrg = await Organization.exists({ inviteCode: candidate });
      if (!existingOrg) {
        newInviteCode = candidate;
        break;
      }
    }

    if (!newInviteCode) {
      return res.status(500).json({ message: 'Failed to generate a unique invite code' });
    }

    const updatedOrganization = await Organization.findByIdAndUpdate(
      req.user.organizationId,
      { inviteCode: newInviteCode },
      { new: true }
    );

    if (!updatedOrganization) {
      return res.status(404).json({ message: 'Workspace not found' });
    }

    return res.json({ inviteCode: updatedOrganization.inviteCode });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const removeMember = async (req, res) => {
  try {
    if (req.user.role !== 'Admin') {
      return res.status(403).json({ message: 'Only admins can remove workspace members' });
    }

    const { memberId } = req.params;

    if (memberId === req.user._id.toString()) {
      return res.status(400).json({ message: 'Admins cannot remove themselves from the workspace' });
    }

    if (!mongoose.Types.ObjectId.isValid(memberId)) {
      return res.status(404).json({ message: 'Member not found in this workspace' });
    }

    const targetUser = await User.findOne({
      _id: memberId,
      organizationId: req.user.organizationId,
    });

    if (!targetUser) {
      return res.status(404).json({ message: 'Member not found in this workspace' });
    }

    await Bug.updateMany(
      { organizationId: req.user.organizationId, assignedTo: memberId },
      { $set: { assignedTo: null } }
    );

    targetUser.organizationId = null;
    targetUser.role = 'Member';
    await targetUser.save();

    return res.json({ message: 'Member removed successfully', memberId });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getOrganizationMembers,
  regenerateInviteCode,
  removeMember,
};
