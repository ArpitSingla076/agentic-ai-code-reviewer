import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      select: false,
    },
    githubId: {
      type: String,
      sparse: true,
      unique: true,
      index: true,
    },
    githubUsername: {
      type: String,
      trim: true,
      default: null,
    },
    // Stored encrypted at rest (Phase 4) and never selected by default.
    githubAccessToken: {
      type: String,
      select: false,
      default: null,
    },
    githubConnectedAt: {
      type: Date,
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
        delete ret.passwordHash;
        delete ret.githubAccessToken;
        return ret;
      },
    },
  }
);

export const User = mongoose.model('User', userSchema);
