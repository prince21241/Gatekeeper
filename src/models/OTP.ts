import { Schema, model, Document } from 'mongoose';

export type OtpType = 'login' | 'signup';

export interface IOTP extends Document {
  email: string;
  codeHash: string;
  type: OtpType;
  expiresAt: Date;
  used: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const OTPSchema = new Schema<IOTP>(
  {
    email: { type: String, required: true, index: true, lowercase: true, trim: true },
    codeHash: { type: String, required: true },
    type: { type: String, enum: ['login', 'signup'], required: true, default: 'login' },
    expiresAt: { type: Date, required: true },
    used: { type: Boolean, required: true, default: false },
  },
  { timestamps: true }
);

// TTL index to automatically delete expired OTPs.
OTPSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
// Helpful compound index for lookups.
OTPSchema.index({ email: 1, type: 1, createdAt: -1 });

export const OTP = model<IOTP>('OTP', OTPSchema);


