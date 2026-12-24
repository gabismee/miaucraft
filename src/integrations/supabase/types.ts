export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      admin_log: {
        Row: {
          action: string
          actor_id: string | null
          actor_name: string
          created_at: string
          detail: string
          id: string
          target: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_name?: string
          created_at?: string
          detail?: string
          id?: string
          target?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_name?: string
          created_at?: string
          detail?: string
          id?: string
          target?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_likes: {
        Row: {
          announcement_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_likes_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          active: boolean
          author_id: string | null
          content: string
          created_at: string
          id: string
          server: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          author_id?: string | null
          content: string
          created_at?: string
          id?: string
          server?: string
        }
        Update: {
          active?: boolean
          author_id?: string | null
          content?: string
          created_at?: string
          id?: string
          server?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      communities: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          id: string
          image_url: string | null
          name: string
          rules: string
          server: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          image_url?: string | null
          name: string
          rules?: string
          server?: string
          topic?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          image_url?: string | null
          name?: string
          rules?: string
          server?: string
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "communities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_invites: {
        Row: {
          community_id: string
          created_at: string
          invited_by: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          community_id: string
          created_at?: string
          invited_by: string
          user_id: string
        }
        Update: {
          community_id?: string
          created_at?: string
          invited_by?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_invites_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_invites_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_invites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_members: {
        Row: {
          community_id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          community_id: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          community_id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_members_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_reads: {
        Row: {
          community_id: string
          last_read_at: string
          muted: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          community_id: string
          last_read_at?: string
          muted?: boolean
          user_id: string
        }
        Update: {
          community_id?: string
          last_read_at?: string
          muted?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_reads_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      content_comments: {
        Row: {
          audio_seconds: number | null
          audio_url: string | null
          author_id: string
          content: string
          created_at: string
          edited_at: string | null
          id: string
          quiz_id: string | null
          reply_to: string | null
          wiki_id: string | null
        }
        ComputedFields: never
        Insert: {
          audio_seconds?: number | null
          audio_url?: string | null
          author_id: string
          content: string
          created_at?: string
          edited_at?: string | null
          id?: string
          quiz_id?: string | null
          reply_to?: string | null
          wiki_id?: string | null
        }
        Update: {
          audio_seconds?: number | null
          audio_url?: string | null
          author_id?: string
          content?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          quiz_id?: string | null
          reply_to?: string | null
          wiki_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_comments_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_comments_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "content_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_comments_wiki_id_fkey"
            columns: ["wiki_id"]
            isOneToOne: false
            referencedRelation: "wiki_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      content_likes: {
        Row: {
          created_at: string
          id: string
          quiz_id: string | null
          user_id: string
          wiki_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          quiz_id?: string | null
          user_id: string
          wiki_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          quiz_id?: string | null
          user_id?: string
          wiki_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_likes_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_likes_wiki_id_fkey"
            columns: ["wiki_id"]
            isOneToOne: false
            referencedRelation: "wiki_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      content_reposts: {
        Row: {
          created_at: string
          id: string
          quiz_id: string | null
          user_id: string
          wiki_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          quiz_id?: string | null
          user_id: string
          wiki_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          quiz_id?: string | null
          user_id?: string
          wiki_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_reposts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_reposts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_reposts_wiki_id_fkey"
            columns: ["wiki_id"]
            isOneToOne: false
            referencedRelation: "wiki_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      content_saves: {
        Row: {
          created_at: string
          id: string
          quiz_id: string | null
          user_id: string
          wiki_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          quiz_id?: string | null
          user_id: string
          wiki_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          quiz_id?: string | null
          user_id?: string
          wiki_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_saves_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_saves_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_saves_wiki_id_fkey"
            columns: ["wiki_id"]
            isOneToOne: false
            referencedRelation: "wiki_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      event_attendees: {
        Row: {
          created_at: string
          event_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_attendees_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_attendees_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_likes: {
        Row: {
          created_at: string
          event_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_likes_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          id: string
          image_url: string | null
          server: string
          starts_at: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          image_url?: string | null
          server?: string
          starts_at: string
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          image_url?: string | null
          server?: string
          starts_at?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_replies: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          parent_id: string | null
          topic_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          parent_id?: string | null
          topic_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "forum_replies_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_replies_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "forum_replies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_replies_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "forum_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_reply_votes: {
        Row: {
          created_at: string
          reply_id: string
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reply_id: string
          user_id: string
          value: number
        }
        Update: {
          created_at?: string
          reply_id?: string
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "forum_reply_votes_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "forum_replies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_reply_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_topic_votes: {
        Row: {
          created_at: string
          topic_id: string
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          topic_id: string
          user_id: string
          value: number
        }
        Update: {
          created_at?: string
          topic_id?: string
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "forum_topic_votes_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "forum_topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_topic_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_topics: {
        Row: {
          author_id: string
          body: string
          category: string
          created_at: string
          id: string
          server: string
          title: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body?: string
          category?: string
          created_at?: string
          id?: string
          server?: string
          title: string
        }
        Update: {
          author_id?: string
          body?: string
          category?: string
          created_at?: string
          id?: string
          server?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "forum_topics_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      gallery_comments: {
        Row: {
          author_id: string
          content: string
          created_at: string
          id: string
          image_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string
          id?: string
          image_id: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          image_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gallery_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gallery_comments_image_id_fkey"
            columns: ["image_id"]
            isOneToOne: false
            referencedRelation: "gallery_images"
            referencedColumns: ["id"]
          },
        ]
      }
      gallery_images: {
        Row: {
          author_id: string
          caption: string
          created_at: string
          id: string
          image_url: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          caption?: string
          created_at?: string
          id?: string
          image_url: string
        }
        Update: {
          author_id?: string
          caption?: string
          created_at?: string
          id?: string
          image_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "gallery_images_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      gallery_likes: {
        Row: {
          created_at: string
          image_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          image_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          image_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gallery_likes_image_id_fkey"
            columns: ["image_id"]
            isOneToOne: false
            referencedRelation: "gallery_images"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gallery_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invites: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          id: string
          note: string
          used_at: string | null
          used_by: string | null
          username: string
        }
        ComputedFields: never
        Insert: {
          code?: string
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string
          used_at?: string | null
          used_by?: string | null
          username?: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string
          used_at?: string | null
          used_by?: string | null
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invites_used_by_fkey"
            columns: ["used_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      market_listings: {
        Row: {
          author_id: string
          closed: boolean
          created_at: string
          description: string
          id: string
          image_url: string | null
          kind: string
          price: string
          server: string
          title: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          closed?: boolean
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          kind: string
          price?: string
          server?: string
          title: string
        }
        Update: {
          author_id?: string
          closed?: boolean
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          kind?: string
          price?: string
          server?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "market_listings_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_medals: {
        Row: {
          awarded_by: string | null
          created_at: string
          medal_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          awarded_by?: string | null
          created_at?: string
          medal_id: string
          user_id: string
        }
        Update: {
          awarded_by?: string | null
          created_at?: string
          medal_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_medals_awarded_by_fkey"
            columns: ["awarded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_medals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      message_favorites: {
        Row: {
          created_at: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_favorites_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      message_poll_options: {
        Row: {
          id: string
          label: string
          message_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          label: string
          message_id: string
          position?: number
        }
        Update: {
          id?: string
          label?: string
          message_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "message_poll_options_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_poll_votes: {
        Row: {
          created_at: string
          message_id: string
          option_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          message_id: string
          option_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          message_id?: string
          option_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_poll_votes_option_id_message_id_fkey"
            columns: ["option_id", "message_id"]
            isOneToOne: false
            referencedRelation: "message_poll_options"
            referencedColumns: ["id", "message_id"]
          },
          {
            foreignKeyName: "message_poll_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reactions: {
        Row: {
          created_at: string
          emoji: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reports: {
        Row: {
          created_at: string
          id: string
          message_id: string
          reason: string
          reporter_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          reason?: string
          reporter_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          reason?: string
          reporter_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reports_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          audio_seconds: number | null
          audio_url: string | null
          author_id: string
          community_id: string
          content: string
          created_at: string
          deleted: boolean
          edited_at: string | null
          id: string
          image_url: string | null
          mentions: string[]
          pinned: boolean
          reply_to: string | null
          sticker_id: string | null
        }
        ComputedFields: never
        Insert: {
          audio_seconds?: number | null
          audio_url?: string | null
          author_id: string
          community_id: string
          content: string
          created_at?: string
          deleted?: boolean
          edited_at?: string | null
          id?: string
          image_url?: string | null
          mentions?: string[]
          pinned?: boolean
          reply_to?: string | null
          sticker_id?: string | null
        }
        Update: {
          audio_seconds?: number | null
          audio_url?: string | null
          author_id?: string
          community_id?: string
          content?: string
          created_at?: string
          deleted?: boolean
          edited_at?: string | null
          id?: string
          image_url?: string | null
          mentions?: string[]
          pinned?: boolean
          reply_to?: string | null
          sticker_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sticker_id_fkey"
            columns: ["sticker_id"]
            isOneToOne: false
            referencedRelation: "stickers"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string
          community_id: string | null
          created_at: string
          id: string
          kind: string
          post_id: string | null
          profile_id: string | null
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          community_id?: string | null
          created_at?: string
          id?: string
          kind: string
          post_id?: string | null
          profile_id?: string | null
          read_at?: string | null
          user_id: string
        }
        Update: {
          actor_id?: string
          community_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          post_id?: string | null
          profile_id?: string | null
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      password_recoveries: {
        Row: {
          code_hash: string | null
          created_at: string
          decided_by: string | null
          details: string
          expires_at: string | null
          id: string
          login_name: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_hash?: string | null
          created_at?: string
          decided_by?: string | null
          details: string
          expires_at?: string | null
          id?: string
          login_name: string
          status?: string
          user_id: string
        }
        Update: {
          code_hash?: string | null
          created_at?: string
          decided_by?: string | null
          details?: string
          expires_at?: string | null
          id?: string
          login_name?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "password_recoveries_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "password_recoveries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_options: {
        Row: {
          id: string
          label: string
          position: number
          post_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          label: string
          position?: number
          post_id: string
        }
        Update: {
          id?: string
          label?: string
          position?: number
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "poll_options_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_votes: {
        Row: {
          created_at: string
          option_id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          option_id: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          option_id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "poll_votes_option_id_post_id_fkey"
            columns: ["option_id", "post_id"]
            isOneToOne: false
            referencedRelation: "poll_options"
            referencedColumns: ["id", "post_id"]
          },
          {
            foreignKeyName: "poll_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comment_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comments: {
        Row: {
          audio_seconds: number | null
          audio_url: string | null
          author_id: string
          content: string
          created_at: string
          edited_at: string | null
          id: string
          post_id: string
          reply_to: string | null
        }
        ComputedFields: never
        Insert: {
          audio_seconds?: number | null
          audio_url?: string | null
          author_id: string
          content: string
          created_at?: string
          edited_at?: string | null
          id?: string
          post_id: string
          reply_to?: string | null
        }
        Update: {
          audio_seconds?: number | null
          audio_url?: string | null
          author_id?: string
          content?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          post_id?: string
          reply_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      post_drafts: {
        Row: {
          author_id: string
          content: string
          id: string
          image_url: string | null
          poll_options: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content?: string
          id?: string
          image_url?: string | null
          poll_options?: string[]
          updated_at?: string
        }
        Update: {
          author_id?: string
          content?: string
          id?: string
          image_url?: string | null
          poll_options?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_drafts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_images: {
        Row: {
          created_at: string
          id: string
          image_url: string
          position: number
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url: string
          position?: number
          post_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string
          position?: number
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_images_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_saves: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_saves_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_saves_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          audio_seconds: number | null
          audio_url: string | null
          author_id: string
          content: string
          created_at: string
          edited_at: string | null
          id: string
          image_url: string | null
          music_artist: string | null
          music_artwork_url: string | null
          music_length: number
          music_preview_url: string | null
          music_spotify_id: string | null
          music_start: number
          music_title: string | null
          music_track_id: number | null
          music_youtube_id: string | null
          repost_of: string | null
          sticker_id: string | null
        }
        ComputedFields: never
        Insert: {
          audio_seconds?: number | null
          audio_url?: string | null
          author_id: string
          content?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          image_url?: string | null
          music_artist?: string | null
          music_artwork_url?: string | null
          music_length?: number
          music_preview_url?: string | null
          music_spotify_id?: string | null
          music_start?: number
          music_title?: string | null
          music_track_id?: number | null
          music_youtube_id?: string | null
          repost_of?: string | null
          sticker_id?: string | null
        }
        Update: {
          audio_seconds?: number | null
          audio_url?: string | null
          author_id?: string
          content?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          image_url?: string | null
          music_artist?: string | null
          music_artwork_url?: string | null
          music_length?: number
          music_preview_url?: string | null
          music_spotify_id?: string | null
          music_start?: number
          music_title?: string | null
          music_track_id?: number | null
          music_youtube_id?: string | null
          repost_of?: string | null
          sticker_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_repost_of_fkey"
            columns: ["repost_of"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_sticker_id_fkey"
            columns: ["sticker_id"]
            isOneToOne: false
            referencedRelation: "stickers"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_pins: {
        Row: {
          post_id: string | null
          user_id: string
          wiki_id: string | null
        }
        ComputedFields: never
        Insert: {
          post_id?: string | null
          user_id: string
          wiki_id?: string | null
        }
        Update: {
          post_id?: string | null
          user_id?: string
          wiki_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_pins_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_pins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_pins_wiki_id_fkey"
            columns: ["wiki_id"]
            isOneToOne: false
            referencedRelation: "wiki_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          accent_color: string | null
          avatar_frame: string | null
          avatar_url: string | null
          background_color: string | null
          background_image_url: string | null
          bio: string
          cover_url: string | null
          created_at: string
          display_name: string
          flags: string[]
          id: string
          minecraft_nick: string
          music_artist: string | null
          music_artwork_url: string | null
          music_length: number
          music_preview_url: string | null
          music_start: number
          music_title: string | null
          music_track_id: number | null
          music_youtube_id: string | null
          muted_notifications: string[]
          name_color: string | null
          name_color_2: string | null
          name_font: string | null
          pronouns: string
          status: string
          thought: string
          wall_permission: string
          welcomed_at: string | null
        }
        ComputedFields: never
        Insert: {
          accent_color?: string | null
          avatar_frame?: string | null
          avatar_url?: string | null
          background_color?: string | null
          background_image_url?: string | null
          bio?: string
          cover_url?: string | null
          created_at?: string
          display_name?: string
          flags?: string[]
          id: string
          minecraft_nick?: string
          music_artist?: string | null
          music_artwork_url?: string | null
          music_length?: number
          music_preview_url?: string | null
          music_start?: number
          music_title?: string | null
          music_track_id?: number | null
          music_youtube_id?: string | null
          muted_notifications?: string[]
          name_color?: string | null
          name_color_2?: string | null
          name_font?: string | null
          pronouns?: string
          status?: string
          thought?: string
          wall_permission?: string
          welcomed_at?: string | null
        }
        Update: {
          accent_color?: string | null
          avatar_frame?: string | null
          avatar_url?: string | null
          background_color?: string | null
          background_image_url?: string | null
          bio?: string
          cover_url?: string | null
          created_at?: string
          display_name?: string
          flags?: string[]
          id?: string
          minecraft_nick?: string
          music_artist?: string | null
          music_artwork_url?: string | null
          music_length?: number
          music_preview_url?: string | null
          music_start?: number
          music_title?: string | null
          music_track_id?: number | null
          music_youtube_id?: string | null
          muted_notifications?: string[]
          name_color?: string | null
          name_color_2?: string | null
          name_font?: string | null
          pronouns?: string
          status?: string
          thought?: string
          wall_permission?: string
          welcomed_at?: string | null
        }
        Relationships: []
      }
      quiz_favorites: {
        Row: {
          created_at: string
          quiz_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          quiz_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          quiz_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_favorites_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_plays: {
        Row: {
          answers: number[] | null
          created_at: string
          id: string
          quiz_id: string
          score: number
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: number[] | null
          created_at?: string
          id?: string
          quiz_id: string
          score: number
          total: number
          user_id: string
        }
        Update: {
          answers?: number[] | null
          created_at?: string
          id?: string
          quiz_id?: string
          score?: number
          total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_plays_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_plays_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          correct: number
          id: string
          image_url: string | null
          options: string[]
          position: number
          quiz_id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          correct: number
          id?: string
          image_url?: string | null
          options: string[]
          position: number
          quiz_id: string
          text: string
        }
        Update: {
          correct?: number
          id?: string
          image_url?: string | null
          options?: string[]
          position?: number
          quiz_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          author_id: string
          created_at: string
          description: string
          id: string
          image_url: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          title: string
        }
        Update: {
          author_id?: string
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      secret_santa_draws: {
        Row: {
          created_at: string
          giver_id: string
          receiver_id: string
          revealed_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          giver_id: string
          receiver_id: string
          revealed_at?: string | null
        }
        Update: {
          created_at?: string
          giver_id?: string
          receiver_id?: string
          revealed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "secret_santa_draws_giver_id_fkey"
            columns: ["giver_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "secret_santa_draws_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      secret_santa_participants: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "secret_santa_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      secret_santa_settings: {
        Row: {
          closes_at: string
          drawn_at: string | null
          id: boolean
        }
        ComputedFields: never
        Insert: {
          closes_at: string
          drawn_at?: string | null
          id?: boolean
        }
        Update: {
          closes_at?: string
          drawn_at?: string | null
          id?: boolean
        }
        Relationships: []
      }
      sticker_saves: {
        Row: {
          created_at: string
          sticker_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          sticker_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          sticker_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sticker_saves_sticker_id_fkey"
            columns: ["sticker_id"]
            isOneToOne: false
            referencedRelation: "stickers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sticker_saves_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stickers: {
        Row: {
          author_id: string
          created_at: string
          id: string
          image_url: string
          name: string
          saves_count: number
        }
        ComputedFields: never
        Insert: {
          author_id: string
          created_at?: string
          id?: string
          image_url: string
          name?: string
          saves_count?: number
        }
        Update: {
          author_id?: string
          created_at?: string
          id?: string
          image_url?: string
          name?: string
          saves_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "stickers_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      support_messages: {
        Row: {
          author_id: string
          content: string
          created_at: string
          id: string
          staff: boolean
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string
          id?: string
          staff?: boolean
          ticket_id: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          staff?: boolean
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          attachment_name: string
          attachment_url: string | null
          author_id: string
          created_at: string
          description: string
          id: string
          kind: string
          staff_response: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          attachment_name?: string
          attachment_url?: string | null
          author_id: string
          created_at?: string
          description?: string
          id?: string
          kind?: string
          staff_response?: string
          status?: string
          title: string
        }
        Update: {
          attachment_name?: string
          attachment_url?: string | null
          author_id?: string
          created_at?: string
          description?: string
          id?: string
          kind?: string
          staff_response?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      voice_sessions: {
        Row: {
          channel: number
          community_id: string
          last_seen: string
          muted: boolean
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: number
          community_id: string
          last_seen?: string
          muted?: boolean
          session_id: string
          user_id: string
        }
        Update: {
          channel?: number
          community_id?: string
          last_seen?: string
          muted?: boolean
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "voice_sessions_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voice_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      voice_signals: {
        Row: {
          created_at: string
          id: string
          payload: NonNullable<Json>
          recipient: string
          sender: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          payload: NonNullable<Json>
          recipient: string
          sender: string
        }
        Update: {
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          recipient?: string
          sender?: string
        }
        Relationships: [
          {
            foreignKeyName: "voice_signals_recipient_fkey"
            columns: ["recipient"]
            isOneToOne: false
            referencedRelation: "voice_sessions"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "voice_signals_sender_fkey"
            columns: ["sender"]
            isOneToOne: false
            referencedRelation: "voice_sessions"
            referencedColumns: ["session_id"]
          },
        ]
      }
      wall_message_likes: {
        Row: {
          created_at: string
          user_id: string
          wall_message_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
          wall_message_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
          wall_message_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wall_message_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wall_message_likes_wall_message_id_fkey"
            columns: ["wall_message_id"]
            isOneToOne: false
            referencedRelation: "wall_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      wall_messages: {
        Row: {
          author_id: string
          content: string
          created_at: string
          edited_at: string | null
          id: string
          profile_id: string
          reply_to: string | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string
          edited_at?: string | null
          id?: string
          profile_id: string
          reply_to?: string | null
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          profile_id?: string
          reply_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wall_messages_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wall_messages_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wall_messages_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "wall_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      wiki_entries: {
        Row: {
          author_id: string
          body: string
          category: string
          created_at: string
          id: string
          image_url: string | null
          sticker_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body?: string
          category?: string
          created_at?: string
          id?: string
          image_url?: string | null
          sticker_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          category?: string
          created_at?: string
          id?: string
          image_url?: string | null
          sticker_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wiki_entries_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wiki_entries_sticker_id_fkey"
            columns: ["sticker_id"]
            isOneToOne: false
            referencedRelation: "stickers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_set_member_status: {
        Args: { _status: string; _user: string }
        Returns: undefined
      }
      admin_set_role: {
        Args: { _role: Database["public"]["Enums"]["app_role"]; _user: string }
        Returns: undefined
      }
      award_member_medal: {
        Args: { _medal: string; _user: string }
        Returns: undefined
      }
      can_access_support: { Args: { _ticket: string }; Returns: boolean }
      can_join_voice: { Args: { _community: string }; Returns: boolean }
      can_manage_community: { Args: { _community: string }; Returns: boolean }
      can_write_wall: { Args: { _profile: string }; Returns: boolean }
      claim_password_recovery: {
        Args: { _hash: string; _login: string }
        Returns: string
      }
      decide_password_recovery: {
        Args: { _hash?: string; _id: string }
        Returns: undefined
      }
      delete_message: { Args: { _id: string }; Returns: undefined }
      edit_message: {
        Args: { _content: string; _id: string }
        Returns: undefined
      }
      finish_password_recovery: {
        Args: { _id: string; _success: boolean }
        Returns: undefined
      }
      get_quiz_edit: { Args: { _quiz: string }; Returns: Json }
      get_support_messages: {
        Args: { _ticket: string }
        Returns: {
          author_name: string
          content: string
          created_at: string
          id: string
          is_own: boolean
          staff: boolean
        }[]
      }
      get_support_tickets: {
        Args: { _mine?: boolean }
        Returns: {
          attachment_name: string
          attachment_url: string
          author_name: string
          created_at: string
          description: string
          id: string
          kind: string
          staff_response: string
          status: string
          title: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      invite_to_community: {
        Args: { _community: string; _user: string }
        Returns: undefined
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_approved: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      manage_support_ticket: {
        Args: { _delete?: boolean; _status?: string; _ticket: string }
        Returns: undefined
      }
      play_quiz: { Args: { _answers: number[]; _quiz: string }; Returns: Json }
      remove_community_member: {
        Args: { _community: string; _user: string }
        Returns: undefined
      }
      remove_member_medal: {
        Args: { _medal: string; _user: string }
        Returns: undefined
      }
      request_password_recovery: {
        Args: { _details: string; _login: string }
        Returns: undefined
      }
      save_quiz_edit: {
        Args: {
          _description: string
          _image_url: string
          _questions: Json
          _quiz: string
          _title: string
        }
        Returns: undefined
      }
      secret_santa_draw: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      set_community_admin: {
        Args: { _admin: boolean; _community: string; _user: string }
        Returns: undefined
      }
      set_community_rules: {
        Args: { _id: string; _rules: string }
        Returns: undefined
      }
      set_message_pinned: {
        Args: { _id: string; _pinned: boolean }
        Returns: undefined
      }
      signup_check: {
        Args: { _code: string; _username: string }
        Returns: string
      }
      signup_status: { Args: { _code: string }; Returns: string }
      unread_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          community_id: string
          unread: number
        }[]
      }
      update_community: {
        Args: {
          _description: string
          _id: string
          _image_url: string
          _name: string
          _rules: string
          _server: string
          _topic: string
        }
        Returns: undefined
      }
      voice_join:
        | { Args: { _community: string; _session: string }; Returns: undefined }
        | {
            Args: { _channel: number; _community: string; _session: string }
            Returns: undefined
          }
      voice_leave: { Args: { _session: string }; Returns: undefined }
      voice_overview: { Args: { _community: string }; Returns: Json }
      voice_send: {
        Args: { _payload: Json; _recipient: string; _session: string }
        Returns: undefined
      }
      voice_sync: { Args: { _muted: boolean; _session: string }; Returns: Json }
      write_admin_log: {
        Args: { _action: string; _detail: string; _target: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
