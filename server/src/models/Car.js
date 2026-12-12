import mongoose from 'mongoose';

const { Schema } = mongoose;

/** A clickable pin. Exterior pins use a 3D `position`; interior pins use panorama `yaw`/`pitch` (degrees). */
const hotspotSchema = new Schema({
  view: { type: String, enum: ['exterior', 'interior'], default: 'exterior' },
  category: {
    type: String,
    enum: ['engine', 'tyre', 'paint', 'dent', 'infotainment', 'interior', 'odometer', 'feature', 'document'],
    default: 'feature',
  },
  severity: { type: String, enum: ['ok', 'info', 'warn'], default: 'info' },
  title: { type: String, required: true },
  titleUr: String,
  note: { type: String, default: '' },
  noteUr: String,
  imageUrl: String,
  position: { x: Number, y: Number, z: Number },
  yaw: Number,
  pitch: Number,
});

const section = new Schema({ grade: { type: String, enum: ['A', 'B', 'C'], default: 'A' }, note: String }, { _id: false });

const carSchema = new Schema(
  {
    slug: { type: String, unique: true, index: true },
    make: { type: String, required: true },
    model: { type: String, required: true },
    variant: String,
    year: { type: Number, required: true },
    price: { type: Number, required: true }, // PKR
    negotiable: { type: Boolean, default: true },
    mileageKm: { type: Number, required: true },
    engineCc: Number,
    fuel: { type: String, default: 'Petrol' },
    transmission: { type: String, default: 'Automatic' },
    bodyType: { type: String, enum: ['sedan', 'hatchback', 'suv'], default: 'sedan' },
    color: String,
    colorHex: { type: String, default: '#c0c4cc' },
    city: { type: String, required: true },
    registrationCity: String,
    auctionGrade: String,
    fuelAverage: { city: Number, highway: Number }, // km per litre
    owners: { type: Number, default: 1 },
    tokenTaxPaid: { type: Boolean, default: true },
    installmentsAllowed: { type: Boolean, default: true }, // admin: does the dealer allow down-payment / installment financing for this car?
    biometricAvailable: { type: Boolean, default: true },
    description: String,
    features: [String],
    inspection: { engine: section, paint: section, tyres: section, interior: section, accident: section },
    dealer: { name: String, phone: String, city: String }, // snapshot copied from the verified Dealer
    dealerRef: { type: Schema.Types.ObjectId, ref: 'Dealer', index: true },
    panoramaUrl: String, // optional 2:1 equirectangular WebP/JPG. If empty, a procedural cabin is rendered.
    status: { type: String, enum: ['available', 'reserved', 'sold'], default: 'available' },
    hotspots: [hotspotSchema],
  },
  { timestamps: true },
);

const clean = (_doc, ret) => {
  ret.id = String(ret._id);
  delete ret.__v;
  return ret;
};
carSchema.set('toJSON', { transform: clean });
hotspotSchema.set('toJSON', { transform: (_d, r) => ({ ...r, id: String(r._id) }) });

export const Car = mongoose.model('Car', carSchema);
