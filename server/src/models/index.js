import mongoose from 'mongoose';

const { Schema } = mongoose;
const clean = (_d, r) => {
  r.id = String(r._id);
  delete r.__v;
  return r;
};

const leadSchema = new Schema(
  {
    car: { type: Schema.Types.ObjectId, ref: 'Car' },
    carTitle: String,
    name: { type: String, required: true },
    phone: { type: String, required: true },
    type: { type: String, enum: ['video_inspection', 'test_drive', 'call_back'], default: 'video_inspection' },
    preferredTime: String,
    note: String,
    source: { type: String, default: 'web' }, // web | avatar
    status: { type: String, enum: ['new', 'contacted', 'closed'], default: 'new' },
  },
  { timestamps: true },
);
leadSchema.set('toJSON', { transform: clean });

const chatLogSchema = new Schema(
  {
    car: { type: Schema.Types.ObjectId, ref: 'Car' },
    sessionId: String,
    userText: String,
    reply: String,
    language: String,
    provider: String,
    action: Schema.Types.Mixed,
    grounded: { type: Boolean, default: true },
    guard: Schema.Types.Mixed,
    latencyMs: Number, // server-side: question -> answer
    voiceLatencyMs: Number, // client-side: end of speech -> avatar starts speaking
  },
  { timestamps: true },
);
chatLogSchema.set('toJSON', { transform: clean });

const userSchema = new Schema({
  name: String,
  email: { type: String, unique: true, required: true },
  phone: String,
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['admin', 'customer'], default: 'customer' },
});

// A customer's saved (hearted) car. priceWhenSaved lets us show "price dropped by PKR X".
const savedSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    car: { type: Schema.Types.ObjectId, ref: 'Car', required: true },
    priceWhenSaved: { type: Number, required: true },
  },
  { timestamps: true },
);
savedSchema.index({ user: 1, car: 1 }, { unique: true });

export const SavedCar = mongoose.model('SavedCar', savedSchema);
export const Lead = mongoose.model('Lead', leadSchema);
export const ChatLog = mongoose.model('ChatLog', chatLogSchema);
export const User = mongoose.model('User', userSchema);
