import { Link } from "react-router-dom";

export default function Logo() {
  return (
    <Link to="/" className="logo" aria-label="EduMathesis home">
      <img className="mark" src="/logo.png" alt="" />
      <b>EduMathesis</b>
    </Link>
  );
}
