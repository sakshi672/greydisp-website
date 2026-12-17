import { TrackForm } from './TrackForm';

export const metadata = { title: 'Track your order' };

export default function TrackPage() {
  return (
    <div className="min-h-screen bg-ivory pb-24 pt-28">
      <div className="container-gd max-w-2xl">
        <p className="eyebrow">Order tracking</p>
        <h1 className="mt-3 font-display text-4xl font-medium tracking-tight">Where is my Greydisp?</h1>
        <p className="lead mt-3">Enter your order number and the email address or phone number you used at checkout.</p>
        <TrackForm />
      </div>
    </div>
  );
}
