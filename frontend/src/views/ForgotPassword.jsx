"use client";
import AuthForm from "../components/Auth/AuthForm";
import PageWrapper from "./PageWrapper";

const ForgotPassword = () => (
  <PageWrapper>
    <AuthForm mode="forgot" />
  </PageWrapper>
);

export default ForgotPassword;
