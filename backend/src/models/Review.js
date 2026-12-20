import mongoose from 'mongoose';

const findingSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: [
        'bug',
        'security',
        'quality',
        'error_handling',
        'testing',
        'performance',
      ],
      required: true,
    },
    severity: {
      type: String,
      enum: ['critical', 'high', 'medium', 'low'],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    filePath: {
      type: String,
      required: true,
      trim: true,
    },
    lineNumber: {
      type: Number,
      default: null,
    },
    endLineNumber: {
      type: Number,
      default: null,
    },
    evidence: {
      type: String,
      default: '',
    },
    impact: {
      type: String,
      default: '',
    },
    suggestedFix: {
      type: String,
      default: '',
    },
    exampleCode: {
      type: String,
      default: '',
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      default: 0.5,
    },
    source: {
      type: String,
      enum: ['eslint', 'custom_rule', 'ai'],
      default: 'ai',
    },
    validationStatus: {
      type: String,
      enum: ['verified_in_diff', 'uncertain', 'needs_manual_check'],
      default: 'needs_manual_check',
    },
  },
  { _id: true }
);

const pipelineStepSchema = new mongoose.Schema(
  {
    stage: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'running', 'completed', 'failed', 'skipped'],
      default: 'pending',
    },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    message: { type: String, default: '' },
  },
  { _id: false }
);

const reviewSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    repositoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Repository',
      required: true,
      index: true,
    },
    pullRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PullRequest',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'running', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
    reviewMode: {
      type: String,
      enum: ['multi_stage', 'baseline'],
      default: 'multi_stage',
    },
    prUnderstanding: {
      summary: { type: String, default: '' },
      purpose: { type: String, default: '' },
      affectedModules: { type: [String], default: [] },
      changeScope: { type: String, default: '' },
      dependencies: { type: [String], default: [] },
    },
    validationStats: {
      rawFindingsCount: { type: Number, default: 0 },
      rejectedMalformed: { type: Number, default: 0 },
      duplicatesRemoved: { type: Number, default: 0 },
      verifiedInDiff: { type: Number, default: 0 },
      uncertain: { type: Number, default: 0 },
      staticFindingsCount: { type: Number, default: 0 },
    },
    reviewSummary: {
      type: String,
      default: '',
    },
    overallStatus: {
      type: String,
      enum: ['Issues Found', 'Needs Attention', 'Looks Good', null],
      default: null,
    },
    findings: {
      type: [findingSchema],
      default: [],
    },
    recommendedTests: {
      type: [String],
      default: [],
    },
    filesAnalyzed: {
      type: Number,
      default: 0,
    },
    skippedFiles: {
      type: [
        {
          filePath: String,
          reason: String,
        },
      ],
      default: [],
    },
    aiModel: {
      type: String,
      default: null,
    },
    totalAiRequests: {
      type: Number,
      default: 0,
    },
    tokenUsage: {
      promptTokens: { type: Number, default: 0 },
      completionTokens: { type: Number, default: 0 },
      totalTokens: { type: Number, default: 0 },
    },
    duration: {
      type: Number, // milliseconds
      default: 0,
    },
    limitations: {
      type: [String],
      default: [],
    },
    pipelineProgress: {
      type: [pipelineStepSchema],
      default: [],
    },
    errorMessage: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

reviewSchema.index({ userId: 1, createdAt: -1 });
reviewSchema.index({ repositoryId: 1, createdAt: -1 });
reviewSchema.index({ userId: 1, pullRequestId: 1, status: 1 });

export const Review = mongoose.model('Review', reviewSchema);
