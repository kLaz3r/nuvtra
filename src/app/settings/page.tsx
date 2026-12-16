/* eslint-disable @typescript-eslint/no-unused-vars */
"use client";

import { Download, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/dist/client/components/navigation";
import Image from "next/image";
import { useEffect, useState } from "react";
import { CountryLabel } from "~/components/CountryLabel";
import { CountrySelect } from "~/components/CountrySelect";
import { ProfileFollowLists } from "~/components/ProfileFollowLists";
import { IconButton } from "~/components/ui/icon-button";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { resolveCountryCode } from "~/lib/countries";
import { getDisplayName } from "~/lib/user";
import { cn } from "~/lib/utils";
import { signOut, useSession } from "~/lib/auth-client";
import { ImageUploadButton } from "~/components/ImageUploadButton";

const TWO_WEEKS_MS = 14 * 24 * 60 * 60 * 1000;

type FormData = {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  location: string;
  bio: string;
  isPrivate: boolean;
  nameChangedAt: string | null;
};

const SettingsPage = () => {
  const router = useRouter();
  const { data: session } = useSession();
  const userId = session?.user.id;
  const [followers, setFollowers] = useState<number>(0);
  const [following, setFollowing] = useState<number>(0);
  const [formData, setFormData] = useState<FormData>({
    id: "",
    name: "",
    username: "",
    location: "RO",
    bio: "",
    avatar: null,
    isPrivate: false,
    nameChangedAt: null,
  });
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    async function getData() {
      if (!userId) return;

      try {
        const response = await fetch("/api/users/get", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            userId,
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to get user data");
        }

        const userData = (await response.json()) as {
          name: string;
          username: string;
          location: string | null;
          bio: string | null;
          avatar: string | null;
          isPrivate?: boolean;
          nameChangedAt?: string | null;
          followerCount?: number;
          followingCount?: number;
        };
        setFollowers(userData.followerCount ?? 0);
        setFollowing(userData.followingCount ?? 0);
        setFormData({
          id: userId,
          name: userData.name ?? userData.username ?? "",
          username: userData.username ?? "",
          location: resolveCountryCode(userData.location ?? "RO") || "RO",
          bio: userData.bio ?? "",
          avatar: userData.avatar ?? null,
          isPrivate: userData.isPrivate ?? false,
          nameChangedAt: userData.nameChangedAt ?? null,
        });
      } catch (error) {
        setError("Failed to fetch user data");
      }
    }
    void getData();
  }, [userId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const response = await fetch("/api/users/update", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: formData.name,
          bio: formData.bio,
          avatar: formData.avatar,
          location: formData.location,
          isPrivate: formData.isPrivate,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        nextAllowedAt?: string;
        user?: {
          name: string;
          username: string;
          location: string | null;
          bio: string | null;
          avatar: string | null;
          isPrivate: boolean;
          nameChangedAt: string | null;
        };
      };

      if (!response.ok) {
        if (data.nextAllowedAt) {
          const date = new Date(data.nextAllowedAt);
          throw new Error(
            `${data.error ?? "Numele nu poate fi schimbat."} Următoarea schimbare este disponibilă pe ${date.toLocaleDateString("ro-RO")}.`,
          );
        }
        throw new Error(data.error ?? "Failed to update user");
      }

      if (data.user) {
        setFormData((prev) => ({
          ...prev,
          name: data.user?.name ?? prev.name,
          location: resolveCountryCode(data.user?.location ?? prev.location),
          nameChangedAt: data.user?.nameChangedAt ?? prev.nameChangedAt,
        }));
      }
      router.push("/feed");
      router.refresh();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Failed to update user",
      );
    }
  };

  const nameChangeAvailableAt = formData.nameChangedAt
    ? new Date(new Date(formData.nameChangedAt).getTime() + TWO_WEEKS_MS)
    : null;
  const canChangeName =
    !nameChangeAvailableAt || nameChangeAvailableAt.getTime() <= Date.now();

  const handleExport = async () => {
    const response = await fetch("/api/users/export");
    if (!response.ok) {
      setError("Exportul datelor a eșuat.");
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `nuvtra-export-${formData.username || "user"}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    if (
      !window.confirm(
        "Sigur vrei să ștergi contul? Această acțiune dezactivează contul și revocă sesiunile.",
      )
    ) {
      return;
    }
    const response = await fetch("/api/users/delete", { method: "POST" });
    if (!response.ok) {
      setError("Ștergerea contului a eșuat.");
      return;
    }
    await signOut();
    router.push("/sign-in");
    router.refresh();
  };

  const handleChange =
    (field: keyof typeof formData) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setFormData((prev) => ({
        ...prev,
        [field]: e.target.value,
      }));
    };

  return (
    <div className="flex flex-col items-center justify-start gap-2 px-4 pt-12 md:gap-4">
      <div className="mb-6 flex items-center gap-4 md:gap-6">
        <div className="relative h-28 w-28 md:h-48 md:w-48">
          <Image
            src={formData.avatar ?? "/default-avatar.png"}
            alt="avatar"
            fill
            sizes="(max-width: 768px) 112px, 192px"
            quality={70}
            className="rounded-full object-cover"
          />
          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 transform">
            <ImageUploadButton
              readyText="Schimbă poza"
              onUploadBegin={() => setIsUploading(true)}
              onUploadError={(message) => {
                setIsUploading(false);
                setError(message);
              }}
              onUploadComplete={(url) => {
                setIsUploading(false);
                setFormData((prev) => ({
                  ...prev,
                  avatar: url,
                }));
              }}
            />
          </div>
        </div>
        <div className="flex flex-col items-start justify-start gap-2">
          <h1 className="text-4xl font-semibold md:text-6xl">
            {getDisplayName(formData.name, formData.username)}
          </h1>
          <p className="text-base text-text-muted">@{formData.username}</p>
          <h3 className="flex items-center gap-2 text-lg font-normal md:text-2xl">
            <CountryLabel location={formData.location} />
          </h3>
          <ProfileFollowLists
            followerCount={followers}
            followingCount={following}
            userId={formData.id}
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      <form
        onSubmit={handleSubmit}
        className="flex w-full max-w-2xl flex-col items-center justify-center gap-2"
      >
        <div className="flex w-full flex-col items-start justify-start gap-2">
          <label htmlFor="settings-handle" className="text-2xl font-semibold">
            Handle
          </label>
          <StyledInput
            id="settings-handle"
            placeholder="handle"
            className="w-full"
            value={formData.username}
            readOnly
          />
          <p className="text-sm text-text-muted">
            Unic și permanent. Handle-ul este setat o singură dată la crearea
            contului.
          </p>
        </div>

        <div className="flex w-full flex-col items-start justify-start gap-2">
          <label htmlFor="settings-name" className="text-2xl font-semibold">
            Nume afișat
          </label>
          <StyledInput
            id="settings-name"
            placeholder="Nume afișat"
            className="w-full"
            value={formData.name}
            onChange={handleChange("name")}
            readOnly={!canChangeName}
            required
          />
          <p className="text-sm text-text-muted">
            {canChangeName
              ? "Poate fi schimbat o dată la două săptămâni."
              : `Poate fi schimbat din nou pe ${nameChangeAvailableAt?.toLocaleDateString("ro-RO")}.`}
          </p>
        </div>

        <div className="flex w-full flex-col items-start justify-start gap-2">
          <label htmlFor="settings-country" className="text-2xl font-semibold">
            Țară
          </label>
          <CountrySelect
            id="settings-country"
            value={formData.location}
            onChange={(location) =>
              setFormData((prev) => ({ ...prev, location }))
            }
            className="w-full"
          />
        </div>
        <div className="flex w-full flex-col items-start justify-start gap-2">
          <label htmlFor="settings-bio" className="text-2xl font-semibold">
            Bio
          </label>
          <Textarea
            id="settings-bio"
            maxLength={500}
            aria-describedby="settings-bio-help"
            className="min-h-32 w-full border border-solid border-primary/40 bg-background"
            value={formData.bio}
            onChange={handleChange("bio")}
          />
          <p id="settings-bio-help" className="text-sm text-text-muted">
            Maximum 500 de caractere.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={formData.isPrivate}
          onClick={() =>
            setFormData((prev) => ({
              ...prev,
              isPrivate: !prev.isPrivate,
            }))
          }
          className="flex w-full items-center justify-between gap-4 rounded-lg border border-primary/30 bg-background p-4 text-left transition-colors hover:border-primary/60"
        >
          <span className="flex flex-col gap-1">
            <span className="text-base font-semibold">Profil privat</span>
            <span className="text-sm text-text-muted">
              Doar urmăritorii pot vedea postările tale.
            </span>
          </span>
          <span
            className={cn(
              "relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-200",
              formData.isPrivate
                ? "border-primary bg-primary"
                : "border-primary/40 bg-background",
            )}
          >
            <span
              className={cn(
                "absolute left-0.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full shadow-sm transition-all duration-200",
                formData.isPrivate
                  ? "translate-x-5 bg-background"
                  : "translate-x-0 bg-primary/60",
              )}
            />
          </span>
        </button>
        <div className="mt-2 flex w-full items-center justify-end">
          <IconButton
            type="submit"
            label="Salveaza"
            variant="primary"
            size="lg"
            tooltipSide="top"
          >
            <Save />
          </IconButton>
        </div>
      </form>
      <div className="mt-8 flex w-full max-w-2xl flex-wrap items-center justify-between gap-3 border-t border-primary/30 pt-4 text-sm">
        <IconButton
          label="Exportă datele"
          variant="outline"
          size="md"
          tooltipSide="top"
          onClick={() => void handleExport()}
        >
          <Download />
        </IconButton>
        <IconButton
          label="Șterge contul"
          variant="destructive"
          size="md"
          tooltipSide="top"
          onClick={() => void handleDeleteAccount()}
        >
          <Trash2 />
        </IconButton>
      </div>
    </div>
  );
};

const StyledInput = ({
  id,
  placeholder,
  className,
  value,
  onChange,
  readOnly = false,
  required = false,
  type = "text",
}: {
  id?: string;
  placeholder: string;
  className: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  readOnly?: boolean;
  required?: boolean;
  type?: string;
}) => {
  return (
    <Input
      id={id}
      type={type}
      placeholder={placeholder}
      className={cn(
        "w-full border border-primary/40 bg-background",
        readOnly && "cursor-not-allowed border-primary/20 text-text-muted",
        className,
      )}
      value={value}
      onChange={onChange}
      readOnly={readOnly}
      required={required}
    />
  );
};

export default SettingsPage;
