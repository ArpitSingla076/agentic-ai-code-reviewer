import mongoose from 'mongoose';

const pullRequestSchema = new mongoose.Schema(
  {
    repositoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Repository',
      required: true,
      index: true,
    },
    githubPullRequestId: {
      type: String,
      required: true,
    },
    number: {
      type: Number,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    author: {
      type: String,
      default: 'unknown',
      trim: true,
    },
    state: {
      type: String,
      enum: ['open', 'closed', 'merged'],
      default: 'open',
      index: true,
    },
    sourceBranch: {
      type: String,
      required: true,
      trim: true,
    },
    targetBranch: {
      type: String,
      required: true,
      trim: true,
    },
    changedFilesCount: {
      type: Number,
      default: 0,
    },
    htmlUrl: {
      type: String,
      required: true,
      trim: true,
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

pullRequestSchema.index({ repositoryId: 1, number: 1 }, { unique: true });

export const PullRequest = mongoose.model('PullRequest', pullRequestSchema);
