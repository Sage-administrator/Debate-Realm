-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "nickname" TEXT,
    "email" TEXT,
    "avatar" TEXT,
    "teamId" TEXT,
    "role" TEXT NOT NULL DEFAULT 'individual',
    "mode" TEXT NOT NULL DEFAULT 'individual',
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Team" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "botAppId" TEXT,
    "botAppSecret" TEXT,
    "botChannelId" TEXT,
    "botIsPrivate" BOOLEAN DEFAULT false,
    "apiToken" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Team_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BotArena" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "teamId" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "matchFormat" TEXT NOT NULL DEFAULT '4v4',
    "originalChannelName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "guildId" TEXT,
    "channelId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BotArena_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BotArenaRole" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "arenaId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "qqRoleId" TEXT,
    "maxCount" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BotArenaRole_arenaId_fkey" FOREIGN KEY ("arenaId") REFERENCES "BotArena" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BotArenaClaim" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "arenaId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BotArenaClaim_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "BotArenaRole" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BotPermissionLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "teamId" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "targetName" TEXT NOT NULL,
    "operator" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "MatchScore" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "matchId" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "judgeName" TEXT NOT NULL,
    "dimensions" TEXT NOT NULL,
    "reason" TEXT,
    "scoreTeamA" INTEGER NOT NULL,
    "scoreTeamB" INTEGER NOT NULL,
    "winner" TEXT NOT NULL,
    "bestDebaterA" TEXT,
    "bestDebaterB" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MatchScore_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MatchScore_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TeamMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "teamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TeamMember_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TeamMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Tournament" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "teamId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "format" TEXT NOT NULL DEFAULT 'single_elimination',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "scheduledAt" DATETIME,
    "venue" TEXT,
    "groupCount" INTEGER,
    "promotePerGroup" INTEGER,
    "topicPool" TEXT,
    "bestDebaterMode" TEXT NOT NULL DEFAULT 'both',
    "assignments" TEXT,
    "registrationOpen" BOOLEAN NOT NULL DEFAULT false,
    "registrationDeadline" DATETIME,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "registrationType" TEXT NOT NULL DEFAULT 'both',
    "teamSize" INTEGER,
    "registrationInfo" TEXT,
    "defaultFieldsConfig" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Tournament_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TournamentTeam" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tournamentId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "groupLabel" TEXT,
    "seed" INTEGER,
    "points" INTEGER NOT NULL DEFAULT 0,
    "wins" INTEGER NOT NULL DEFAULT 0,
    "draws" INTEGER NOT NULL DEFAULT 0,
    "losses" INTEGER NOT NULL DEFAULT 0,
    "scoreFor" INTEGER NOT NULL DEFAULT 0,
    "scoreAgainst" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "TournamentTeam_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TournamentJudge" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tournamentId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    CONSTRAINT "TournamentJudge_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TopicVote" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tournamentId" TEXT NOT NULL,
    "matchId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "topics" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "allowedVoters" TEXT,
    "multipleChoice" BOOLEAN NOT NULL DEFAULT false,
    "deadline" DATETIME,
    "showResults" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TopicVote_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TopicVote_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TopicVoteRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "voteId" TEXT NOT NULL,
    "topicIndices" TEXT NOT NULL,
    "userId" TEXT,
    "voterType" TEXT NOT NULL,
    "voterName" TEXT,
    "voterFingerprint" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TopicVoteRecord_voteId_fkey" FOREIGN KEY ("voteId") REFERENCES "TopicVote" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DebateTopic" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tournamentId" TEXT NOT NULL,
    "affirmative" TEXT NOT NULL,
    "negative" TEXT NOT NULL,
    "category" TEXT,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DebateTopic_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Questionnaire" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tournamentId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "settings" TEXT,
    "createdBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Questionnaire_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuestionnaireQuestion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "questionnaireId" TEXT NOT NULL,
    "fieldKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "questionType" TEXT NOT NULL,
    "options" TEXT,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "visibilityRule" TEXT,
    "meta" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "QuestionnaireQuestion_questionnaireId_fkey" FOREIGN KEY ("questionnaireId") REFERENCES "Questionnaire" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuestionnaireSubmission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "questionnaireId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "respondentUserId" TEXT,
    "respondentName" TEXT,
    "answers" TEXT NOT NULL,
    "meta" TEXT,
    "submittedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "QuestionnaireSubmission_questionnaireId_fkey" FOREIGN KEY ("questionnaireId") REFERENCES "Questionnaire" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Match" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tournamentId" TEXT,
    "standaloneMatchId" TEXT,
    "round" TEXT NOT NULL,
    "orderNum" INTEGER NOT NULL,
    "teamA" TEXT,
    "teamB" TEXT,
    "winner" TEXT,
    "scoreA" INTEGER NOT NULL DEFAULT 0,
    "scoreB" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "scheduledAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "topic" TEXT,
    "affirmativeSide" TEXT,
    "bestDebaterA" TEXT,
    "bestDebaterB" TEXT,
    "judge" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" DATETIME,
    "deletedBy" TEXT,
    "deleteReason" TEXT,
    "promotedFromA" TEXT,
    "promotedFromB" TEXT,
    "isBye" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "Match_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Match_standaloneMatchId_fkey" FOREIGN KEY ("standaloneMatchId") REFERENCES "StandaloneMatch" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StandaloneMatch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "venue" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "scheduledAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StandaloneMatch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Timer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "matchId" TEXT,
    "matchType" TEXT NOT NULL,
    "topicPro" TEXT NOT NULL,
    "topicCon" TEXT NOT NULL,
    "phases" TEXT NOT NULL,
    "currentPhase" INTEGER NOT NULL DEFAULT 0,
    "proRemaining" INTEGER NOT NULL DEFAULT 0,
    "conRemaining" INTEGER NOT NULL DEFAULT 0,
    "proRunning" BOOLEAN NOT NULL DEFAULT false,
    "conRunning" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Timer_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MemberAssignedMatch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "memberId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MemberAssignedMatch_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "TeamMember" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MemberAssignedMatch_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TimerTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tournamentId" TEXT,
    "standaloneMatchId" TEXT,
    "phases" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TimerTemplate_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TimerTemplate_standaloneMatchId_fkey" FOREIGN KEY ("standaloneMatchId") REFERENCES "StandaloneMatch" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "UserLoginSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenVersion" INTEGER NOT NULL,
    "deviceInfo" TEXT NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "loggedInAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "loggedOutAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "UserLoginSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DebateTimerProject" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tournamentId" TEXT,
    "standaloneMatchId" TEXT,
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "positiveTopic" TEXT,
    "negativeTopic" TEXT,
    "teamPositiveName" TEXT,
    "teamNegativeName" TEXT,
    "uiConfig" TEXT,
    "skinConfig" TEXT,
    "audioConfig" TEXT,
    "teamLogoConfig" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DebateTimerProject_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DebateTimerProject_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DebateTimerProject_standaloneMatchId_fkey" FOREIGN KEY ("standaloneMatchId") REFERENCES "StandaloneMatch" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DebateTimerStage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "duration" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "description" TEXT,
    "orderIndex" INTEGER NOT NULL,
    "positiveDuration" INTEGER,
    "negativeDuration" INTEGER,
    "allowedRoles" TEXT,
    "speaker" TEXT,
    "speakerMode" INTEGER DEFAULT 0,
    "questioner" TEXT,
    "questionerMode" INTEGER DEFAULT 0,
    "responder" TEXT,
    "responders" TEXT,
    "respondersMode" INTEGER DEFAULT 0,
    "firstSpeaker" TEXT,
    "protectionTime" INTEGER,
    "positiveSpeakers" TEXT,
    "negativeSpeakers" TEXT,
    "questionDuration" INTEGER,
    "answerDuration" INTEGER,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "speakers" TEXT,
    "pptImage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DebateTimerStage_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "DebateTimerProject" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Registration" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tournamentId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "userId" TEXT,
    "teamName" TEXT,
    "submitterName" TEXT NOT NULL,
    "contactPhone" TEXT NOT NULL,
    "contactEmail" TEXT,
    "notes" TEXT,
    "customData" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "reviewedAt" DATETIME,
    "reviewedBy" TEXT,
    "reviewNote" TEXT,
    "convertedTeamId" TEXT,
    "accountCreated" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "Registration_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Registration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RegistrationMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "registrationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "preferredPosition" TEXT,
    "experience" TEXT,
    "userId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RegistrationMember_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "Registration" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RegistrationField" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tournamentId" TEXT NOT NULL,
    "fieldName" TEXT NOT NULL,
    "fieldKey" TEXT NOT NULL,
    "fieldType" TEXT NOT NULL DEFAULT 'text',
    "fieldOptions" TEXT,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "appliesTo" TEXT NOT NULL DEFAULT 'both',
    "placeholder" TEXT,
    "description" TEXT,
    "width" TEXT NOT NULL DEFAULT 'full',
    "systemField" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "RegistrationField_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ScheduledPost" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "teamId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'discussion',
    "channelId" TEXT NOT NULL,
    "tags" TEXT,
    "pollOptions" TEXT,
    "scheduleType" TEXT NOT NULL DEFAULT 'once',
    "runAt" DATETIME,
    "timeHHMM" TEXT,
    "weekday" INTEGER,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Shanghai',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "lastRunAt" DATETIME,
    "lastResult" TEXT,
    "nextRunAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ScheduledPost_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ScheduledPostRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scheduledPostId" TEXT NOT NULL,
    "runAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL,
    "message" TEXT,
    "postTaskId" TEXT,
    CONSTRAINT "ScheduledPostRun_scheduledPostId_fkey" FOREIGN KEY ("scheduledPostId") REFERENCES "ScheduledPost" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE INDEX "User_role_mode_idx" ON "User"("role", "mode");

-- CreateIndex
CREATE UNIQUE INDEX "Team_apiToken_key" ON "Team"("apiToken");

-- CreateIndex
CREATE UNIQUE INDEX "BotArena_channelId_key" ON "BotArena"("channelId");

-- CreateIndex
CREATE INDEX "BotArena_teamId_idx" ON "BotArena"("teamId");

-- CreateIndex
CREATE INDEX "BotArena_teamId_status_idx" ON "BotArena"("teamId", "status");

-- CreateIndex
CREATE INDEX "BotArena_guildId_status_idx" ON "BotArena"("guildId", "status");

-- CreateIndex
CREATE INDEX "BotArenaRole_arenaId_idx" ON "BotArenaRole"("arenaId");

-- CreateIndex
CREATE INDEX "BotArenaRole_qqRoleId_idx" ON "BotArenaRole"("qqRoleId");

-- CreateIndex
CREATE INDEX "BotArenaClaim_arenaId_idx" ON "BotArenaClaim"("arenaId");

-- CreateIndex
CREATE INDEX "BotArenaClaim_userId_idx" ON "BotArenaClaim"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "BotArenaClaim_arenaId_roleId_userId_key" ON "BotArenaClaim"("arenaId", "roleId", "userId");

-- CreateIndex
CREATE INDEX "BotPermissionLog_teamId_idx" ON "BotPermissionLog"("teamId");

-- CreateIndex
CREATE INDEX "BotPermissionLog_teamId_createdAt_idx" ON "BotPermissionLog"("teamId", "createdAt");

-- CreateIndex
CREATE INDEX "BotPermissionLog_action_idx" ON "BotPermissionLog"("action");

-- CreateIndex
CREATE INDEX "MatchScore_matchId_idx" ON "MatchScore"("matchId");

-- CreateIndex
CREATE INDEX "MatchScore_tournamentId_idx" ON "MatchScore"("tournamentId");

-- CreateIndex
CREATE UNIQUE INDEX "MatchScore_matchId_judgeName_key" ON "MatchScore"("matchId", "judgeName");

-- CreateIndex
CREATE UNIQUE INDEX "TeamMember_teamId_userId_key" ON "TeamMember"("teamId", "userId");

-- CreateIndex
CREATE INDEX "TournamentTeam_tournamentId_idx" ON "TournamentTeam"("tournamentId");

-- CreateIndex
CREATE INDEX "TournamentTeam_tournamentId_points_idx" ON "TournamentTeam"("tournamentId", "points");

-- CreateIndex
CREATE INDEX "TournamentTeam_tournamentId_groupLabel_points_idx" ON "TournamentTeam"("tournamentId", "groupLabel", "points");

-- CreateIndex
CREATE INDEX "TournamentJudge_tournamentId_idx" ON "TournamentJudge"("tournamentId");

-- CreateIndex
CREATE INDEX "TopicVote_tournamentId_idx" ON "TopicVote"("tournamentId");

-- CreateIndex
CREATE INDEX "TopicVote_matchId_idx" ON "TopicVote"("matchId");

-- CreateIndex
CREATE INDEX "TopicVote_tournamentId_status_idx" ON "TopicVote"("tournamentId", "status");

-- CreateIndex
CREATE INDEX "TopicVoteRecord_voteId_idx" ON "TopicVoteRecord"("voteId");

-- CreateIndex
CREATE UNIQUE INDEX "TopicVoteRecord_voteId_userId_key" ON "TopicVoteRecord"("voteId", "userId");

-- CreateIndex
CREATE INDEX "DebateTopic_tournamentId_idx" ON "DebateTopic"("tournamentId");

-- CreateIndex
CREATE INDEX "Questionnaire_tournamentId_idx" ON "Questionnaire"("tournamentId");

-- CreateIndex
CREATE INDEX "Questionnaire_sourceType_sourceId_idx" ON "Questionnaire"("sourceType", "sourceId");

-- CreateIndex
CREATE INDEX "Questionnaire_tournamentId_sourceType_idx" ON "Questionnaire"("tournamentId", "sourceType");

-- CreateIndex
CREATE INDEX "Questionnaire_tournamentId_status_idx" ON "Questionnaire"("tournamentId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Questionnaire_tournamentId_sourceType_sourceId_key" ON "Questionnaire"("tournamentId", "sourceType", "sourceId");

-- CreateIndex
CREATE INDEX "QuestionnaireQuestion_questionnaireId_idx" ON "QuestionnaireQuestion"("questionnaireId");

-- CreateIndex
CREATE INDEX "QuestionnaireQuestion_questionnaireId_sortOrder_idx" ON "QuestionnaireQuestion"("questionnaireId", "sortOrder");

-- CreateIndex
CREATE INDEX "QuestionnaireSubmission_questionnaireId_idx" ON "QuestionnaireSubmission"("questionnaireId");

-- CreateIndex
CREATE INDEX "QuestionnaireSubmission_respondentUserId_idx" ON "QuestionnaireSubmission"("respondentUserId");

-- CreateIndex
CREATE INDEX "QuestionnaireSubmission_submittedAt_idx" ON "QuestionnaireSubmission"("submittedAt");

-- CreateIndex
CREATE UNIQUE INDEX "QuestionnaireSubmission_sourceType_sourceId_key" ON "QuestionnaireSubmission"("sourceType", "sourceId");

-- CreateIndex
CREATE INDEX "Match_tournamentId_idx" ON "Match"("tournamentId");

-- CreateIndex
CREATE INDEX "Match_standaloneMatchId_idx" ON "Match"("standaloneMatchId");

-- CreateIndex
CREATE INDEX "Match_tournamentId_round_orderNum_idx" ON "Match"("tournamentId", "round", "orderNum");

-- CreateIndex
CREATE INDEX "Match_tournamentId_status_idx" ON "Match"("tournamentId", "status");

-- CreateIndex
CREATE INDEX "Match_tournamentId_deletedAt_idx" ON "Match"("tournamentId", "deletedAt");

-- CreateIndex
CREATE INDEX "Match_standaloneMatchId_deletedAt_idx" ON "Match"("standaloneMatchId", "deletedAt");

-- CreateIndex
CREATE INDEX "StandaloneMatch_userId_idx" ON "StandaloneMatch"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Timer_matchId_key" ON "Timer"("matchId");

-- CreateIndex
CREATE INDEX "Timer_matchId_idx" ON "Timer"("matchId");

-- CreateIndex
CREATE INDEX "MemberAssignedMatch_memberId_idx" ON "MemberAssignedMatch"("memberId");

-- CreateIndex
CREATE INDEX "MemberAssignedMatch_matchId_idx" ON "MemberAssignedMatch"("matchId");

-- CreateIndex
CREATE UNIQUE INDEX "MemberAssignedMatch_memberId_matchId_key" ON "MemberAssignedMatch"("memberId", "matchId");

-- CreateIndex
CREATE UNIQUE INDEX "TimerTemplate_tournamentId_key" ON "TimerTemplate"("tournamentId");

-- CreateIndex
CREATE UNIQUE INDEX "TimerTemplate_standaloneMatchId_key" ON "TimerTemplate"("standaloneMatchId");

-- CreateIndex
CREATE INDEX "UserLoginSession_userId_idx" ON "UserLoginSession"("userId");

-- CreateIndex
CREATE INDEX "UserLoginSession_userId_isActive_idx" ON "UserLoginSession"("userId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "DebateTimerProject_tournamentId_key" ON "DebateTimerProject"("tournamentId");

-- CreateIndex
CREATE UNIQUE INDEX "DebateTimerProject_standaloneMatchId_key" ON "DebateTimerProject"("standaloneMatchId");

-- CreateIndex
CREATE INDEX "DebateTimerProject_userId_idx" ON "DebateTimerProject"("userId");

-- CreateIndex
CREATE INDEX "DebateTimerProject_tournamentId_idx" ON "DebateTimerProject"("tournamentId");

-- CreateIndex
CREATE INDEX "DebateTimerProject_standaloneMatchId_idx" ON "DebateTimerProject"("standaloneMatchId");

-- CreateIndex
CREATE INDEX "DebateTimerStage_projectId_idx" ON "DebateTimerStage"("projectId");

-- CreateIndex
CREATE INDEX "Registration_tournamentId_idx" ON "Registration"("tournamentId");

-- CreateIndex
CREATE INDEX "Registration_tournamentId_status_idx" ON "Registration"("tournamentId", "status");

-- CreateIndex
CREATE INDEX "Registration_tournamentId_type_idx" ON "Registration"("tournamentId", "type");

-- CreateIndex
CREATE INDEX "Registration_userId_idx" ON "Registration"("userId");

-- CreateIndex
CREATE INDEX "RegistrationMember_registrationId_idx" ON "RegistrationMember"("registrationId");

-- CreateIndex
CREATE INDEX "RegistrationField_tournamentId_idx" ON "RegistrationField"("tournamentId");

-- CreateIndex
CREATE INDEX "ScheduledPost_teamId_idx" ON "ScheduledPost"("teamId");

-- CreateIndex
CREATE INDEX "ScheduledPost_teamId_status_nextRunAt_idx" ON "ScheduledPost"("teamId", "status", "nextRunAt");

-- CreateIndex
CREATE INDEX "ScheduledPost_status_nextRunAt_idx" ON "ScheduledPost"("status", "nextRunAt");

-- CreateIndex
CREATE INDEX "ScheduledPostRun_scheduledPostId_idx" ON "ScheduledPostRun"("scheduledPostId");
