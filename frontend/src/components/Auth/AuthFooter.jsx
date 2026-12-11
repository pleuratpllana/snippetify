import Link from "next/link";

const AuthFooterText = ({ question, linkText, linkTo }) => (
  <p className="text-sm mt- text-center">
    {question} <Link href={linkTo}>{linkText}</Link>
  </p>
);

export default AuthFooterText;
