import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * A dealership. Dealers do NOT log in. The single admin visits the showroom in person,
 * checks the documents, then marks the dealer "verified". Only verified dealers can have cars listed.
 */
const dealerSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    ownerName: String,
    phone: { type: String, required: true },
    whatsapp: String,
    email: String,
    address: String,
    city: { type: String, required: true },
    licenseNo: String, // NTN / showroom registration (admin-only field)
    status: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
    verifiedAt: Date,
    verifiedBy: String, // admin email
    inspectionDate: Date, // date of the in-person visit
    inspectionNote: String, // what the admin checked (admin-only field)
  },
  { timestamps: true },
);

dealerSchema.set('toJSON', {
  transform: (_d, r) => {
    r.id = String(r._id);
    delete r.__v;
    return r;
  },
});

export const Dealer = mongoose.model('Dealer', dealerSchema);

/** What each kind of visitor may see. Guests: name + city + verified badge. Logged-in users: + contact details. Admin: everything. */
export function dealerView(d, user) {
  const o = d.toObject ? d.toObject() : d;
  const view = {
    id: String(o._id),
    name: o.name,
    city: o.city,
    status: o.status,
    verified: o.status === 'verified',
    verifiedAt: o.verifiedAt,
    inspectionDate: o.inspectionDate,
    contactVisible: !!user,
  };
  if (user) Object.assign(view, { ownerName: o.ownerName, phone: o.phone, whatsapp: o.whatsapp, email: o.email, address: o.address });
  if (user?.role === 'admin') Object.assign(view, { licenseNo: o.licenseNo, inspectionNote: o.inspectionNote, verifiedBy: o.verifiedBy, createdAt: o.createdAt });
  return view;
}

export const dealerSnapshot = (d) => ({ name: d.name, phone: d.phone, city: d.city });
