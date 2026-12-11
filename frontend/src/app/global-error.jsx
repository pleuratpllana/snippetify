"use client";

export default function GlobalError({ reset }) {
  return (
    <html lang="en">
      <body>
        <main role="alert" className="p-8 text-center">
          <h1>Something went wrong</h1>
          <p className="mb-6">Please reload the page and try again.</p>
          <button type="button" onClick={() => reset()}>Try again</button>
        </main>
      </body>
    </html>
  );
}
