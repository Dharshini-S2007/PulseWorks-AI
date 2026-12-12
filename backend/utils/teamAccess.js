const mongoose = require("mongoose");
const Team = require("../models/Team");

const getAccessibleTeam = async (user, teamId) => {
  if (!mongoose.Types.ObjectId.isValid(teamId)) {
    return null;
  }

  const team = await Team.findById(teamId);

  if (!team || team.status !== "Active") {
    return null;
  }

  // Admins can access any active team
  if (user.role === "admin") {
    return team;
  }

  const userId = String(user._id);

  const isMember = team.members.some(
    (memberId) => String(memberId) === userId
  );

  const isTeamLeader =
    team.teamLeader && String(team.teamLeader) === userId;

  if (isMember || isTeamLeader) {
    return team;
  }

  return null;
};

module.exports = getAccessibleTeam;