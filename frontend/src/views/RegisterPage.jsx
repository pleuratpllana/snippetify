"use client";
import AuthForm from "../components/Auth/AuthForm";
import PageWrapper from "./PageWrapper";

const RegisterPage = () => (
  <PageWrapper>
    <AuthForm mode="register" />
  </PageWrapper>
);

export default RegisterPage;
