import { Schema, model, Document } from 'mongoose';

export interface IUser extends Document {
  email: string;
  isEmailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    isEmailVerified: { type: Boolean, required: true, default: false },
  },
  { timestamps: true }
);

export const User = model<IUser>('User', UserSchema);


