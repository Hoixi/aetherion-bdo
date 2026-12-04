"use client";
import Image from "next/image";
import { useState } from "react";
import { Shield } from "lucide-react";
import { characterBanner } from "../lib/class-banners";
import { getPortraitUrl, getClassByID } from "../lib/classes";
export function CharacterBackdrop({
  classId,
  spec,
  className = "",
  priority = false,
  wide = false,
}: {
  classId: string;
  spec: string;
  className?: string;
  priority?: boolean;
  wide?: boolean;
}) {
  const source = characterBanner(classId, spec, wide);
  const [failed, setFailed] = useState("");
  return (
    <div className={`character-backdrop ${className}`} aria-hidden="true">
      {source && failed !== source && (
        <Image
          src={source}
          alt=""
          fill
          sizes={
            wide
              ? "100vw"
              : "(max-width:700px) 100vw, (max-width:1100px) 50vw, 33vw"
          }
          unoptimized={wide}
          priority={priority}
          onError={() => setFailed(source)}
        />
      )}
      <div className="character-backdrop-shade" />
    </div>
  );
}
export function CharacterPortrait({
  classId,
  spec,
}: {
  classId: string;
  spec: string;
}) {
  const src = getPortraitUrl(classId, spec);
  const [failed, setFailed] = useState("");
  return (
    <span className="character-portrait">
      {src && failed !== src ? (
        <Image
          src={src}
          alt={`${getClassByID(classId)?.name ?? "Karakter"} portresi`}
          fill
          sizes="64px"
          onError={() => setFailed(src)}
        />
      ) : (
        <Shield size={24} aria-hidden="true" />
      )}
    </span>
  );
}
