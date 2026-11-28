-- Social state used by the community store: follows and direct messages.
-- Also allows an authenticated member to add the company for a posted job.

BEGIN;

CREATE TABLE IF NOT EXISTS public.follows (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    follower_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    following_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(follower_id, following_id),
    CHECK (follower_id <> following_id)
);

CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CHECK (sender_id <> recipient_id)
);

CREATE INDEX IF NOT EXISTS idx_follows_following ON public.follows(following_id);
CREATE INDEX IF NOT EXISTS idx_messages_participants ON public.messages(sender_id, recipient_id);

ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Follows are viewable by everyone" ON public.follows;
CREATE POLICY "Follows are viewable by everyone" ON public.follows
  FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Users can follow other members" ON public.follows;
CREATE POLICY "Users can follow other members" ON public.follows
  FOR INSERT WITH CHECK (follower_id = public.current_profile_id());
DROP POLICY IF EXISTS "Users can unfollow other members" ON public.follows;
CREATE POLICY "Users can unfollow other members" ON public.follows
  FOR DELETE USING (follower_id = public.current_profile_id());

DROP POLICY IF EXISTS "Messages are visible to participants" ON public.messages;
CREATE POLICY "Messages are visible to participants" ON public.messages
  FOR SELECT USING (sender_id = public.current_profile_id() OR recipient_id = public.current_profile_id());
DROP POLICY IF EXISTS "Members can send messages" ON public.messages;
CREATE POLICY "Members can send messages" ON public.messages
  FOR INSERT WITH CHECK (sender_id = public.current_profile_id());
DROP POLICY IF EXISTS "Recipients can mark messages as read" ON public.messages;
CREATE POLICY "Recipients can mark messages as read" ON public.messages
  FOR UPDATE USING (recipient_id = public.current_profile_id())
  WITH CHECK (recipient_id = public.current_profile_id());

DROP POLICY IF EXISTS "Authenticated members can add companies" ON public.companies;
CREATE POLICY "Authenticated members can add companies" ON public.companies
  FOR INSERT WITH CHECK (public.current_profile_id() IS NOT NULL);

COMMIT;
