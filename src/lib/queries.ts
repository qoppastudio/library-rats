import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { MemberStats } from "./scoring";

export type Group = Tables<"groups">;
export type Challenge = Tables<"challenges">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);

export const profileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, name, avatar_url")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const avatarUrlQuery = (path: string) =>
  queryOptions({
    queryKey: ["avatar", path],
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("avatars").createSignedUrl(path, 3600);
      if (error) return null;
      return data.signedUrl;
    },
  });

export const myGroupsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["groups", "mine", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("group_members")
        .select("role, joined_at, groups(id, name, description, format, unit)")
        .eq("user_id", userId)
        .order("joined_at", { ascending: false });
      if (error) throw error;
      return data.flatMap((row) => (row.groups ? [{ role: row.role, ...row.groups }] : []));
    },
  });

export const groupQuery = (groupId: string) =>
  queryOptions({
    queryKey: ["group", groupId],
    queryFn: async (): Promise<Group | null> => {
      if (!isUuid(groupId)) return null;
      const { data, error } = await supabase
        .from("groups")
        .select("*")
        .eq("id", groupId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const membersQuery = (groupId: string) =>
  queryOptions({
    queryKey: ["group", groupId, "members"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("group_members")
        .select("user_id, role, joined_at, profiles(name, avatar_url)")
        .eq("group_id", groupId)
        .order("joined_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

export const groupInvitesQuery = (groupId: string) =>
  queryOptions({
    queryKey: ["group", groupId, "invites"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("group_invites")
        .select("id, email, status, created_at, expires_at, token")
        .eq("group_id", groupId)
        .neq("status", "cancelled")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

export const peekInviteQuery = (token: string) =>
  queryOptions({
    queryKey: ["invite", token],
    queryFn: async () => {
      if (!isUuid(token)) return null;
      const { data, error } = await supabase.rpc("peek_group_invite", { _token: token });
      if (error) throw error;
      return data[0] ?? null;
    },
  });

export const challengesQuery = (groupId: string) =>
  queryOptions({
    queryKey: ["group", groupId, "challenges"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("challenges")
        .select("*")
        .eq("group_id", groupId)
        .order("starts_on", { ascending: false })
        .order("id");
      if (error) throw error;
      return data;
    },
  });

export const commentsQuery = (groupId: string) =>
  queryOptions({
    queryKey: ["group", groupId, "comments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comments")
        .select("id, body, created_at, user_id, profiles(name, avatar_url)")
        .eq("group_id", groupId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

export const challengeQuery = (challengeId: string) =>
  queryOptions({
    queryKey: ["challenge", challengeId],
    queryFn: async (): Promise<Challenge | null> => {
      if (!isUuid(challengeId)) return null;
      const { data, error } = await supabase
        .from("challenges")
        .select("*")
        .eq("id", challengeId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const nominationsQuery = (challengeId: string) =>
  queryOptions({
    queryKey: ["challenge", challengeId, "nominations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("book_nominations")
        .select("id, title, author, user_id, profiles(name, avatar_url)")
        .eq("challenge_id", challengeId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

/** One row per member; only the caller's own row when the admin hides individual pace. */
export const memberStatsQuery = (challengeId: string) =>
  queryOptions({
    queryKey: ["challenge", challengeId, "member-stats"],
    queryFn: async (): Promise<MemberStats[]> => {
      const { data, error } = await supabase.rpc("challenge_member_stats", {
        _challenge_id: challengeId,
      });
      if (error) throw error;
      return data.map((row) => ({
        userId: row.user_id,
        name: row.name || "Leitor",
        avatarPath: row.avatar_url,
        totalAmount: Number(row.total_amount),
        readDays: row.read_days ?? [],
        booksFinished: Number(row.books_finished),
      }));
    },
  });

export const groupStatsQuery = (challengeId: string) =>
  queryOptions({
    queryKey: ["challenge", challengeId, "group-stats"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("challenge_group_stats", {
        _challenge_id: challengeId,
      });
      if (error) throw error;
      const row = data[0];
      return {
        memberCount: Number(row?.member_count ?? 0),
        activeReaders: Number(row?.active_readers ?? 0),
        totalAmount: Number(row?.total_amount ?? 0),
        readingDays: Number(row?.reading_days ?? 0),
        booksFinished: Number(row?.books_finished ?? 0),
      };
    },
  });

export const challengeEditionsQuery = (challengeId: string) =>
  queryOptions({
    queryKey: ["challenge", challengeId, "editions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("challenge_editions")
        .select("user_id, total_pages, edition")
        .eq("challenge_id", challengeId);
      if (error) throw error;
      return data;
    },
  });

export const myChallengeEditionQuery = (challengeId: string, userId: string) =>
  queryOptions({
    queryKey: ["challenge", challengeId, "edition", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("challenge_editions")
        .select("user_id, total_pages, edition")
        .eq("challenge_id", challengeId)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const myLatestCheckInQuery = (challengeId: string, userId: string) =>
  queryOptions({
    queryKey: ["challenge", challengeId, "my-latest", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("check_ins")
        .select("amount, read_on")
        .eq("challenge_id", challengeId)
        .eq("user_id", userId)
        .order("read_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const recentCheckInsQuery = (challengeId: string) =>
  queryOptions({
    queryKey: ["challenge", challengeId, "check-ins"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("check_ins")
        .select(
          "id, amount, read_on, book_title, note, created_at, user_id, profiles(name, avatar_url)",
        )
        .eq("challenge_id", challengeId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(20);
      if (error) throw error;
      return data;
    },
  });

export const myCompletedBooksQuery = (challengeId: string, userId: string) =>
  queryOptions({
    queryKey: ["challenge", challengeId, "my-books", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("completed_books")
        .select("id, title, author, finished_on")
        .eq("challenge_id", challengeId)
        .eq("user_id", userId)
        .order("finished_on", { ascending: false })
        .order("id");
      if (error) throw error;
      return data;
    },
  });
