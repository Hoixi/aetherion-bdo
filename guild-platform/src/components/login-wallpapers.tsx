"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
export function LoginWallpapers() {
  const [files, setFiles] = useState(["/wallpapers/aetherion-02.webp"]);
  const [active, setActive] = useState(0);
  useEffect(() => {
    let stopped = false;
    fetch("/api/wallpapers").then((r) => r.json()).then((d: { files: string[] }) => {
      if (!stopped && d.files.length) { setFiles(d.files); setActive(Math.floor(Math.random() * d.files.length)); }
    }).catch(() => {});
    return () => { stopped = true; };
  }, []);
  useEffect(() => {
    if (files.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setActive((v) => (v + 1) % files.length), 10000);
    return () => clearInterval(timer);
  }, [files]);
  return <div className="login-wallpapers" aria-hidden="true">{files.map((src, i) => <Image key={src} src={src} alt="" fill unoptimized priority={i === active} className={i === active ? "is-active" : ""} sizes="(max-width:800px) 100vw, 55vw" />)}</div>;
}
