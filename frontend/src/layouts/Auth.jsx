import FormHeader from "../components/Auth/FormHeader";
import Image from "next/image";
import UntitledImageAsset from "../assets/Untitled-1.jpg";

const AuthLayout = ({ children, title, subtitle, showProductVisual = false }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 min-h-screen">
    <div className="bg-[var(--color-bg)] w-full flex flex-col justify-center px-4 md:px-6 lg:px-8 xl:px-40 py-10">
      {title && <FormHeader title={title} description={subtitle} />}
      {children}
    </div>
    <div className="hidden md:flex my-14 mr-14 overflow-hidden rounded-xl bg-[var(--color-superlightbg)] flex-col justify-center items-center">
      {showProductVisual ? (
        <div className="relative flex h-full w-full flex-col justify-center px-8 py-10 lg:px-12">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[var(--color-accent)]/20 blur-3xl" />
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.18em] text-[var(--color-darkaccent)]">Your code, in its place</p>
          <h3 className="max-w-md text-3xl leading-tight lg:text-4xl">Welcome to Snippetify</h3>
          <p className="mt-3 max-w-md text-[var(--color-muted)]">A calmer home for the snippets you reach for every day.</p>
          <div className="relative mt-8 w-full overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-2 shadow-xl transition-transform duration-500 hover:-translate-y-1">
            <Image
              src={UntitledImageAsset}
              alt="Snippetify code snippet workspace"
              sizes="(max-width: 1280px) 45vw, 40vw"
              className="h-auto w-full rounded-xl"
            />
          </div>
          <div className="absolute bottom-7 right-7 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 shadow-lg lg:bottom-10 lg:right-10">
            <p className="mb-0 text-sm font-medium">Save it once.</p>
            <p className="mb-0 text-xs text-[var(--color-muted)]">Find it whenever you need it.</p>
          </div>
        </div>
      ) : (
        <div className="p-20">
          <h3 className="text-center">Welcome to Snippetify</h3>
        </div>
      )}
    </div>
  </div>
);

export default AuthLayout;
