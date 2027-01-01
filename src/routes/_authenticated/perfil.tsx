import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Camera } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { RouteError, RouteNotFound } from "@/components/RouteStates";
import { UserAvatar } from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/labels";
import { profileQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_BYTES = 5 * 1024 * 1024;

export const Route = createFileRoute("/_authenticated/perfil")({
  head: () => ({
    meta: pageMeta("Meu perfil — Library Rats", "Seu nome e sua foto no Library Rats.", {
      private: true,
    }),
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery(context.user.id)),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: ProfilePage,
});

function ProfilePage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: profile } = useSuspenseQuery(profileQuery(user.id));
  const [name, setName] = useState(profile?.name ?? "");
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["profile", user.id] });

  const saveName = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("profiles")
        .update({ name: name.trim(), updated_at: new Date().toISOString() })
        .eq("id", user.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Nome atualizado.");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const uploadPhoto = useMutation({
    mutationFn: async (file: File) => {
      const ext = IMAGE_TYPES[file.type];
      if (!ext) throw { code: "P0001", message: "Envie uma foto em JPG, PNG ou WebP." };
      if (file.size > MAX_BYTES) throw { code: "P0001", message: "A foto precisa ter até 5 MB." };
      const path = `${user.id}/${Date.now()}.${ext}`;
      const upload = await supabase.storage
        .from("avatars")
        .upload(path, file, { contentType: file.type });
      if (upload.error) throw upload.error;
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: path, updated_at: new Date().toISOString() })
        .eq("id", user.id);
      if (error) throw error;
      const previous = profile?.avatar_url;
      if (previous) await supabase.storage.from("avatars").remove([previous]);
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Foto atualizada.");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim()) saveName.mutate();
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold">Meu perfil</h1>

      <section className="rounded-lg border bg-card p-5">
        <h2 className="text-xl font-semibold">Foto</h2>
        <div className="mt-4 flex items-center gap-4">
          <UserAvatar
            name={profile?.name || user.email}
            path={profile?.avatar_url}
            className="size-20"
          />
          <div className="min-w-0">
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              aria-label="Escolher foto de perfil"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadPhoto.mutate(file);
                e.target.value = "";
              }}
            />
            <Button
              variant="outline"
              disabled={uploadPhoto.isPending}
              onClick={() => fileInput.current?.click()}
            >
              <Camera aria-hidden="true" />
              {uploadPhoto.isPending
                ? "Enviando…"
                : profile?.avatar_url
                  ? "Trocar foto"
                  : "Adicionar foto"}
            </Button>
            <p className="mt-2 text-sm text-muted-foreground">JPG, PNG ou WebP, até 5 MB.</p>
          </div>
        </div>
      </section>

      <form onSubmit={submit} className="rounded-lg border bg-card p-5">
        <h2 className="text-xl font-semibold">Nome</h2>
        <div className="mt-4 space-y-2">
          <Label htmlFor="profile-name">Como você aparece nos clubes</Label>
          <Input
            id="profile-name"
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <Button type="submit" className="mt-4" disabled={saveName.isPending || !name.trim()}>
          Salvar nome
        </Button>
        <p className="mt-4 text-sm text-muted-foreground">Conta: {user.email}</p>
      </form>
    </div>
  );
}
