import mongoose from 'mongoose';

const modeSummarySchema = new mongoose.Schema(
  {
    truePositives: { type: Number, default: 0 },
    falsePositives: { type: Number, default: 0 },
    falseNegatives: { type: Number, default: 0 },
    precision: { type: Number, default: null },
    recall: { type: Number, default: null },
    f1Score: { type: Number, default: null },
    avgLatencyMs: { type: Number, default: null },
    completionRate: { type: Number, default: null },
    apiFailures: { type: Number, default: 0 },
    totalAiRequests: { type: Number, default: 0 },
    totalTokens: { type: Number, default: 0 },
    duplicatesRemoved: { type: Number, default: 0 },
  },
  { _id: false }
);

const caseComparisonSchema = new mongoose.Schema(
  {
    caseId: { type: String, required: true },
    title: { type: String, required: true },
    expectedCount: { type: Number, default: 0 },
    baseline: {
      succeeded: { type: Boolean, default: false },
      truePositives: { type: Number, default: 0 },
      falsePositives: { type: Number, default: 0 },
      falseNegatives: { type: Number, default: 0 },
      durationMs: { type: Number, default: 0 },
      errorMessage: { type: String, default: null },
    },
    multiStage: {
      succeeded: { type: Boolean, default: false },
      truePositives: { type: Number, default: 0 },
      falsePositives: { type: Number, default: 0 },
      falseNegatives: { type: Number, default: 0 },
      duplicatesRemoved: { type: Number, default: 0 },
      durationMs: { type: Number, default: 0 },
      errorMessage: { type: String, default: null },
    },
  },
  { _id: false }
);

const evaluationRunSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    aiModel: { type: String, required: true },
    casesCount: { type: Number, required: true },
    durationMs: { type: Number, default: 0 },
    baseline: { type: modeSummarySchema, required: true },
    multiStage: { type: modeSummarySchema, required: true },
    caseResults: { type: [caseComparisonSchema], default: [] },
    notes: { type: String, default: '' },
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

evaluationRunSchema.index({ userId: 1, createdAt: -1 });

export const EvaluationRun = mongoose.model('EvaluationRun', evaluationRunSchema);
