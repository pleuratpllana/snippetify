"use client";
import { motion, useAnimation } from "framer-motion";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

const PageWrapper = ({ children, className }) => {
  const controls = useAnimation();
  const pathname = usePathname();

  useEffect(() => {
    // Trigger a subtle fade/slide on navigation
    controls.start({
      opacity: [0, 1],
      y: [10, 0],
      transition: { duration: 0.2, ease: "easeOut" },
    });
  }, [pathname, controls]);

  return (
    <motion.div
      animate={controls}
      initial={{ opacity: 0, y: 10 }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export default PageWrapper;
