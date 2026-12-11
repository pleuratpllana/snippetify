"use client";

export default function ProtectedError({ reset }) {
  return (
    <main className="mx-auto max-w-xl p-8 text-center" role="alert">
      <h1>Something went wrong</h1>
      <p className="mb-6">Your workspace could not be loaded. Please try again.</p>
      <button type="button" onClick={() => reset()} className="reactlinkbutton">Try again</button>
    </main>
  );
}
