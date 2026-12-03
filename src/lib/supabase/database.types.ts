/**
 * Hand-written Supabase contract matching both migrations. Regenerate with
 * `supabase gen types typescript` once the live schema is stable.
 */
type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row, Insert> = {
  Row: Row;
  Insert: Insert;
  Update: Partial<Insert>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      universities: Table<
        {
          id: string;
          name: string;
          short_name: string | null;
          logo_url: string | null;
          city: string | null;
          website: string | null;
          created_at: string | null;
        },
        {
          id?: string;
          name: string;
          short_name?: string | null;
          logo_url?: string | null;
          city?: string | null;
          website?: string | null;
        }
      >;
      faculties: Table<
        {
          id: string;
          university_id: string | null;
          name: string;
          code: string | null;
          short_name: string | null;
          category_key: string | null;
          description: string | null;
          accent_color: string | null;
          featured_communities: string[] | null;
          display_order: number | null;
        },
        {
          id?: string;
          university_id?: string | null;
          name: string;
          code?: string | null;
          short_name?: string | null;
          category_key?: string | null;
          description?: string | null;
          accent_color?: string | null;
          featured_communities?: string[] | null;
          display_order?: number | null;
        }
      >;
      departments: Table<
        { id: string; faculty_id: string | null; name: string },
        { id?: string; faculty_id?: string | null; name: string }
      >;
      profiles: Table<
        {
          id: string;
          auth_user_id: string | null;
          full_name: string;
          email: string;
          role: Database['public']['Enums']['user_role'];
          avatar_url: string | null;
          bio: string | null;
          headline: string | null;
          university: string | null;
          faculty: string | null;
          major: string | null;
          student_id: string | null;
          enrollment_year: number | null;
          expected_graduation_year: number | null;
          graduation_year: number | null;
          current_company: string | null;
          current_position: string | null;
          department: string | null;
          lecturer_id: string | null;
          is_mentor_available: boolean | null;
          mentor_expertise: string[] | null;
          skills: string[] | null;
          linkedin_url: string | null;
          github_url: string | null;
          portfolio_url: string | null;
          cover_url: string | null;
          location: string | null;
          industry: string | null;
          interests: string[] | null;
          is_innovator: boolean | null;
          project_title: string | null;
          achievement: string | null;
          activity_indicator: string | null;
          requested_role: Database['public']['Enums']['user_role'];
          verification_status: Database['public']['Enums']['profile_verification_status'];
          account_status: Database['public']['Enums']['account_status'];
          created_at: string | null;
          updated_at: string | null;
        },
        {
          id?: string;
          auth_user_id?: string | null;
          full_name: string;
          email: string;
          role?: Database['public']['Enums']['user_role'];
          avatar_url?: string | null;
          bio?: string | null;
          headline?: string | null;
          university?: string | null;
          faculty?: string | null;
          major?: string | null;
          student_id?: string | null;
          enrollment_year?: number | null;
          expected_graduation_year?: number | null;
          graduation_year?: number | null;
          current_company?: string | null;
          current_position?: string | null;
          department?: string | null;
          lecturer_id?: string | null;
          is_mentor_available?: boolean | null;
          mentor_expertise?: string[] | null;
          skills?: string[] | null;
          linkedin_url?: string | null;
          github_url?: string | null;
          portfolio_url?: string | null;
          cover_url?: string | null;
          location?: string | null;
          industry?: string | null;
          interests?: string[] | null;
          is_innovator?: boolean | null;
          project_title?: string | null;
          achievement?: string | null;
          activity_indicator?: string | null;
          requested_role?: Database['public']['Enums']['user_role'];
          verification_status?: Database['public']['Enums']['profile_verification_status'];
          account_status?: Database['public']['Enums']['account_status'];
        }
      >;
      connections: Table<
        { id: string; user_id: string | null; connected_user_id: string | null; created_at: string | null },
        { id?: string; user_id?: string | null; connected_user_id?: string | null }
      >;
      connection_requests: Table<
        {
          id: string;
          sender_id: string | null;
          receiver_id: string | null;
          status: string;
          note: string | null;
          created_at: string | null;
          updated_at: string | null;
        },
        {
          id?: string;
          sender_id: string | null;
          receiver_id: string | null;
          status?: string;
          note?: string | null;
          updated_at?: string | null;
        }
      >;
      companies: Table<
        {
          id: string;
          name: string;
          logo_url: string | null;
          industry: string | null;
          location: string | null;
          website: string | null;
          description: string | null;
          verified: boolean | null;
          created_at: string | null;
        },
        {
          id?: string;
          name: string;
          logo_url?: string | null;
          industry?: string | null;
          location?: string | null;
          website?: string | null;
          description?: string | null;
          verified?: boolean | null;
        }
      >;
      events: Table<
        {
          id: string;
          organizer_id: string | null;
          title: string;
          description: string;
          banner_url: string | null;
          category: Database['public']['Enums']['event_category'];
          event_date: string;
          start_time: string;
          end_time: string;
          location: string;
          is_online: boolean | null;
          online_link: string | null;
          registration_deadline: string | null;
          max_participants: number | null;
          current_participants: number | null;
          status: string;
          tags: string[] | null;
          faculty: string | null;
          agenda: string[] | null;
          is_featured: boolean | null;
          created_at: string | null;
          updated_at: string | null;
        },
        {
          id?: string;
          organizer_id: string | null;
          title: string;
          description: string;
          banner_url?: string | null;
          category?: Database['public']['Enums']['event_category'];
          event_date: string;
          start_time: string;
          end_time: string;
          location: string;
          is_online?: boolean | null;
          online_link?: string | null;
          registration_deadline?: string | null;
          max_participants?: number | null;
          current_participants?: number | null;
          status?: string;
          tags?: string[] | null;
          faculty?: string | null;
          agenda?: string[] | null;
          is_featured?: boolean | null;
        }
      >;
      event_registrations: Table<
        {
          id: string;
          event_id: string | null;
          user_id: string | null;
          registration_date: string | null;
          status: string;
          notes: string | null;
        },
        { id?: string; event_id: string | null; user_id: string | null; status?: string; notes?: string | null }
      >;
      job_vacancies: Table<
        {
          id: string;
          company_id: string | null;
          poster_id: string | null;
          title: string;
          description: string;
          requirements: string[] | null;
          location: string;
          employment_type: Database['public']['Enums']['job_type'];
          salary_range: string | null;
          deadline: string | null;
          application_url: string | null;
          status: string;
          work_mode: string | null;
          faculty: string | null;
          created_at: string | null;
          updated_at: string | null;
        },
        {
          id?: string;
          company_id: string | null;
          poster_id?: string | null;
          title: string;
          description: string;
          requirements?: string[] | null;
          location: string;
          employment_type?: Database['public']['Enums']['job_type'];
          salary_range?: string | null;
          deadline?: string | null;
          application_url?: string | null;
          status?: string;
          work_mode?: string | null;
          faculty?: string | null;
        }
      >;
      job_applications: Table<
        {
          id: string;
          job_id: string | null;
          applicant_id: string | null;
          resume_url: string | null;
          cover_note: string | null;
          status: string;
          applied_at: string | null;
        },
        {
          id?: string;
          job_id: string | null;
          applicant_id: string | null;
          resume_url?: string | null;
          cover_note?: string | null;
          status?: string;
        }
      >;
      saved_jobs: Table<
        { id: string; user_id: string | null; job_id: string | null; created_at: string | null },
        { id?: string; user_id: string | null; job_id: string | null }
      >;
      saved_events: Table<
        { id: string; user_id: string | null; event_id: string | null; created_at: string | null },
        { id?: string; user_id: string | null; event_id: string | null }
      >;
      mentorship_requests: Table<
        {
          id: string;
          student_id: string | null;
          mentor_id: string | null;
          topic: string;
          message: string;
          preferred_schedule: string | null;
          status: string;
          created_at: string | null;
          updated_at: string | null;
        },
        {
          id?: string;
          student_id: string | null;
          mentor_id: string | null;
          topic: string;
          message: string;
          preferred_schedule?: string | null;
          status?: string;
        }
      >;
      notifications: Table<
        {
          id: string;
          user_id: string | null;
          title: string;
          message: string;
          type: string;
          link: string | null;
          is_read: boolean | null;
          created_at: string | null;
        },
        {
          id?: string;
          user_id: string | null;
          title: string;
          message: string;
          type: string;
          link?: string | null;
          is_read?: boolean | null;
        }
      >;
      reports: Table<
        {
          id: string;
          reporter_id: string | null;
          target_type: string;
          target_id: string;
          reason: string;
          status: string;
          created_at: string | null;
        },
        {
          id?: string;
          reporter_id?: string | null;
          target_type: string;
          target_id: string;
          reason: string;
          status?: string;
        }
      >;
      follows: Table<
        { id: string; follower_id: string | null; following_id: string | null; created_at: string | null },
        { id?: string; follower_id: string | null; following_id: string | null }
      >;
      messages: Table<
        {
          id: string;
          sender_id: string | null;
          recipient_id: string | null;
          body: string;
          is_read: boolean | null;
          created_at: string | null;
        },
        { id?: string; sender_id: string | null; recipient_id: string | null; body: string }
      >;
      user_roles: Table<
        {
          id: string;
          user_id: string;
          role: Database['public']['Enums']['app_role'];
          verification_status: Database['public']['Enums']['verification_status'];
          assigned_by: string | null;
          assigned_at: string;
          verified_by: string | null;
          verified_at: string | null;
          rejection_reason: string | null;
          suspended_by: string | null;
          suspended_at: string | null;
          suspension_reason: string | null;
        },
        {
          id?: string;
          user_id: string;
          role: Database['public']['Enums']['app_role'];
          verification_status?: Database['public']['Enums']['verification_status'];
          assigned_by?: string | null;
          verified_by?: string | null;
          verified_at?: string | null;
          rejection_reason?: string | null;
          suspended_by?: string | null;
          suspended_at?: string | null;
          suspension_reason?: string | null;
        }
      >;
      student_profiles: Table<
        {
          user_id: string;
          student_id: string | null;
          faculty: string | null;
          department: string | null;
          enrollment_year: number | null;
          expected_graduation_year: number | null;
          created_at: string;
          updated_at: string;
        },
        {
          user_id: string;
          student_id?: string | null;
          faculty?: string | null;
          department?: string | null;
          enrollment_year?: number | null;
          expected_graduation_year?: number | null;
        }
      >;
      alumni_profiles: Table<
        {
          user_id: string;
          alumni_id: string | null;
          nim: string | null;
          faculty: string | null;
          department: string | null;
          graduation_year: number | null;
          created_at: string;
          updated_at: string;
        },
        {
          user_id: string;
          alumni_id?: string | null;
          nim?: string | null;
          faculty?: string | null;
          department?: string | null;
          graduation_year?: number | null;
        }
      >;
      lecturer_profiles: Table<
        {
          user_id: string;
          lecturer_id: string | null;
          faculty: string | null;
          department: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          user_id: string;
          lecturer_id?: string | null;
          faculty?: string | null;
          department?: string | null;
        }
      >;
      admin_permissions: Table<
        {
          id: string;
          user_id: string;
          permission: string;
          granted_by: string | null;
          granted_at: string;
        },
        {
          id?: string;
          user_id: string;
          permission: string;
          granted_by?: string | null;
        }
      >;
      verification_audit_logs: Table<
        {
          id: string;
          user_role_id: string;
          actor_id: string;
          previous_status: Database['public']['Enums']['verification_status'];
          new_status: Database['public']['Enums']['verification_status'];
          reason: string | null;
          created_at: string;
        },
        {
          id?: string;
          user_role_id: string;
          actor_id: string;
          previous_status: Database['public']['Enums']['verification_status'];
          new_status: Database['public']['Enums']['verification_status'];
          reason?: string | null;
        }
      >;
      account_status_audit_logs: Table<
        {
          id: string;
          user_id: string;
          actor_id: string;
          previous_status: Database['public']['Enums']['account_status'];
          new_status: Database['public']['Enums']['account_status'];
          reason: string;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          actor_id: string;
          previous_status: Database['public']['Enums']['account_status'];
          new_status: Database['public']['Enums']['account_status'];
          reason: string;
        }
      >;
      lecturer_invitations: Table<
        {
          id: string;
          token_hash: string;
          intended_role: Database['public']['Enums']['app_role'];
          invited_email: string | null;
          created_by: string | null;
          created_at: string;
          expires_at: string;
          used_by: string | null;
          used_at: string | null;
          revoked_by: string | null;
          revoked_at: string | null;
        },
        {
          id?: string;
          token_hash: string;
          intended_role?: Database['public']['Enums']['app_role'];
          invited_email?: string | null;
          created_by?: string | null;
          expires_at: string;
        }
      >;
      user_settings: Table<
        {
          user_id: string;
          setting_key: string;
          setting_value: Json;
          updated_at: string;
        },
        {
          user_id: string;
          setting_key: string;
          setting_value?: Json;
        }
      >;
      auth_identifier_rate_limits: Table<
        {
          rate_key_hash: string;
          window_started_at: string;
          attempt_count: number;
        },
        {
          rate_key_hash: string;
          window_started_at?: string;
          attempt_count?: number;
        }
      >;
    };
    Views: Record<string, never>;
    Functions: {
      assign_user_role: {
        Args: {
          target_user_id: string;
          requested_role: Database['public']['Enums']['app_role'];
        };
        Returns: string;
      };
      revoke_user_role: {
        Args: {
          target_user_role_id: string;
          revoke_reason: string;
        };
        Returns: undefined;
      };
      review_user_role: {
        Args: {
          target_user_role_id: string;
          next_status: Database['public']['Enums']['verification_status'];
          review_reason?: string | null;
        };
        Returns: undefined;
      };
      set_account_status: {
        Args: {
          target_user_id: string;
          next_status: Database['public']['Enums']['account_status'];
          status_reason: string;
        };
        Returns: undefined;
      };
      update_own_profile: {
        Args: {
          requested_role: Database['public']['Enums']['app_role'];
          profile_updates: Json;
          identity_updates?: Json;
        };
        Returns: undefined;
      };
      create_lecturer_invitation: {
        Args: {
          invited_email_value?: string | null;
          valid_for?: string;
        };
        Returns: Json;
      };
      revoke_lecturer_invitation: {
        Args: {
          target_invitation_id: string;
        };
        Returns: undefined;
      };
      set_admin_permission: {
        Args: {
          target_user_id: string;
          permission_value: string;
          should_grant: boolean;
        };
        Returns: undefined;
      };
      consume_identifier_login_attempt: {
        Args: {
          rate_key_hash_value: string;
        };
        Returns: boolean;
      };
      has_active_role: {
        Args: {
          required_role: Database['public']['Enums']['app_role'];
        };
        Returns: boolean;
      };
      has_admin_permission: {
        Args: {
          required_permission: string;
        };
        Returns: boolean;
      };
      current_profile_id: {
        Args: Record<string, never>;
        Returns: string | null;
      };
      get_profile_connections: {
        Args: {
          target_profile_id: string;
        };
        Returns: { related_profile_id: string }[];
      };
      get_profile_network: {
        Args: {
          target_profile_id: string;
        };
        Returns: { related_profile_id: string; relation: string }[];
      };
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: {
      profile_verification_status: 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
      user_role: 'STUDENT' | 'ALUMNI' | 'LECTURER' | 'ADMIN';
      app_role: 'STUDENT' | 'ALUMNI' | 'LECTURER' | 'ADMIN';
      verification_status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
      account_status: 'ACTIVE' | 'SUSPENDED' | 'DISABLED';
      event_category:
        | 'Academic'
        | 'Workshop'
        | 'Seminar'
        | 'Webinar'
        | 'Networking'
        | 'Career Fair'
        | 'Campus Gathering'
        | 'Competition';
      job_type: 'Internship' | 'Full-time' | 'Part-time' | 'Freelance' | 'Remote';
    };
    CompositeTypes: Record<string, never>;
  };
};

export type FacultyRow = Database['public']['Tables']['faculties']['Row'];
export type DepartmentRow = Database['public']['Tables']['departments']['Row'];
export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type ProfileInsert = Database['public']['Tables']['profiles']['Insert'];
export type EventRow = Database['public']['Tables']['events']['Row'];
export type JobRow = Database['public']['Tables']['job_vacancies']['Row'];
export type CompanyRow = Database['public']['Tables']['companies']['Row'];
export type MentorshipRow = Database['public']['Tables']['mentorship_requests']['Row'];
export type NotificationRow = Database['public']['Tables']['notifications']['Row'];
export type ConnectionRequestRow = Database['public']['Tables']['connection_requests']['Row'];
