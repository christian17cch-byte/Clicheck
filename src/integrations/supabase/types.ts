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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      cliches: {
        Row: {
          accumulated_meters: number
          code: string
          color_name: string
          color_type: string
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          incorporated_at: string
          job_id: string
          life_meters: number
          notes: string | null
          replaces_id: string | null
          retire_notes: string | null
          retire_reason: string | null
          retired_at: string | null
          status: Database["public"]["Enums"]["cliche_status"]
          updated_at: string
        }
        Insert: {
          accumulated_meters?: number
          code?: string
          color_name: string
          color_type?: string
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          incorporated_at?: string
          job_id: string
          life_meters: number
          notes?: string | null
          replaces_id?: string | null
          retire_notes?: string | null
          retire_reason?: string | null
          retired_at?: string | null
          status?: Database["public"]["Enums"]["cliche_status"]
          updated_at?: string
        }
        Update: {
          accumulated_meters?: number
          code?: string
          color_name?: string
          color_type?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          incorporated_at?: string
          job_id?: string
          life_meters?: number
          notes?: string | null
          replaces_id?: string | null
          retire_notes?: string | null
          retire_reason?: string | null
          retired_at?: string | null
          status?: Database["public"]["Enums"]["cliche_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cliches_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cliches_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cliches_replaces_id_fkey"
            columns: ["replaces_id"]
            isOneToOne: false
            referencedRelation: "cliche_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cliches_replaces_id_fkey"
            columns: ["replaces_id"]
            isOneToOne: false
            referencedRelation: "cliches"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          alert_mode: Database["public"]["Enums"]["alert_mode"]
          created_at: string
          default_life_meters: number
          id: string
          name: string
          orange_percent: number
          orange_remaining: number
          plan: string
          subscription_status: string
          updated_at: string
          yellow_percent: number
          yellow_remaining: number
        }
        Insert: {
          alert_mode?: Database["public"]["Enums"]["alert_mode"]
          created_at?: string
          default_life_meters?: number
          id?: string
          name: string
          orange_percent?: number
          orange_remaining?: number
          plan?: string
          subscription_status?: string
          updated_at?: string
          yellow_percent?: number
          yellow_remaining?: number
        }
        Update: {
          alert_mode?: Database["public"]["Enums"]["alert_mode"]
          created_at?: string
          default_life_meters?: number
          id?: string
          name?: string
          orange_percent?: number
          orange_remaining?: number
          plan?: string
          subscription_status?: string
          updated_at?: string
          yellow_percent?: number
          yellow_remaining?: number
        }
        Relationships: []
      }
      company_members: {
        Row: {
          company_id: string
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_members_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          cliche_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          details: Json
          event_type: string
          id: string
          incident_id: string | null
          job_id: string | null
          machine_id: string | null
          production_id: string | null
          summary: string
        }
        Insert: {
          cliche_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          details?: Json
          event_type: string
          id?: string
          incident_id?: string | null
          job_id?: string | null
          machine_id?: string | null
          production_id?: string | null
          summary: string
        }
        Update: {
          cliche_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          details?: Json
          event_type?: string
          id?: string
          incident_id?: string | null
          job_id?: string | null
          machine_id?: string | null
          production_id?: string | null
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_cliche_id_fkey"
            columns: ["cliche_id"]
            isOneToOne: false
            referencedRelation: "cliche_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_cliche_id_fkey"
            columns: ["cliche_id"]
            isOneToOne: false
            referencedRelation: "cliches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_machine_id_fkey"
            columns: ["machine_id"]
            isOneToOne: false
            referencedRelation: "machines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      incidents: {
        Row: {
          cliche_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          incident_date: string
          incident_type: string
          job_id: string | null
          machine_id: string | null
          resolved: boolean
          resolved_at: string | null
        }
        Insert: {
          cliche_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          incident_date?: string
          incident_type: string
          job_id?: string | null
          machine_id?: string | null
          resolved?: boolean
          resolved_at?: string | null
        }
        Update: {
          cliche_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          incident_date?: string
          incident_type?: string
          job_id?: string | null
          machine_id?: string | null
          resolved?: boolean
          resolved_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "incidents_cliche_id_fkey"
            columns: ["cliche_id"]
            isOneToOne: false
            referencedRelation: "cliche_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_cliche_id_fkey"
            columns: ["cliche_id"]
            isOneToOne: false
            referencedRelation: "cliches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_machine_id_fkey"
            columns: ["machine_id"]
            isOneToOne: false
            referencedRelation: "machines"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          active: boolean
          client_name: string | null
          company_id: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          job_number: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          client_name?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          job_number: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          client_name?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          job_number?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      machines: {
        Row: {
          active: boolean
          company_id: string
          created_at: string
          description: string | null
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          company_id: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          company_id?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "machines_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      production_items: {
        Row: {
          cliche_id: string
          company_id: string
          created_at: string
          id: string
          meters: number
          production_id: string
        }
        Insert: {
          cliche_id: string
          company_id: string
          created_at?: string
          id?: string
          meters: number
          production_id: string
        }
        Update: {
          cliche_id?: string
          company_id?: string
          created_at?: string
          id?: string
          meters?: number
          production_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "production_items_cliche_id_fkey"
            columns: ["cliche_id"]
            isOneToOne: false
            referencedRelation: "cliche_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_items_cliche_id_fkey"
            columns: ["cliche_id"]
            isOneToOne: false
            referencedRelation: "cliches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_items_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "productions"
            referencedColumns: ["id"]
          },
        ]
      }
      productions: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          job_id: string
          machine_id: string
          meters: number
          notes: string | null
          production_date: string
          status: Database["public"]["Enums"]["production_status"]
          void_reason: string | null
          voided_at: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          job_id: string
          machine_id: string
          meters: number
          notes?: string | null
          production_date?: string
          status?: Database["public"]["Enums"]["production_status"]
          void_reason?: string | null
          voided_at?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          job_id?: string
          machine_id?: string
          meters?: number
          notes?: string | null
          production_date?: string
          status?: Database["public"]["Enums"]["production_status"]
          void_reason?: string | null
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "productions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "productions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "productions_machine_id_fkey"
            columns: ["machine_id"]
            isOneToOne: false
            referencedRelation: "machines"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
        }
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
        }
        Relationships: []
      }
    }
    Views: {
      cliche_overview: {
        Row: {
          accumulated_meters: number | null
          alert_level: string | null
          client_name: string | null
          code: string | null
          color_name: string | null
          color_type: string | null
          company_id: string | null
          consumed_percent: number | null
          created_at: string | null
          id: string | null
          incorporated_at: string | null
          job_id: string | null
          job_number: string | null
          life_meters: number | null
          notes: string | null
          remaining_meters: number | null
          replaces_id: string | null
          retire_notes: string | null
          retire_reason: string | null
          retired_at: string | null
          status: Database["public"]["Enums"]["cliche_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "cliches_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cliches_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cliches_replaces_id_fkey"
            columns: ["replaces_id"]
            isOneToOne: false
            referencedRelation: "cliche_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cliches_replaces_id_fkey"
            columns: ["replaces_id"]
            isOneToOne: false
            referencedRelation: "cliches"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      cliche_alert_level: {
        Args: {
          _accum: number
          _life: number
          _mode: Database["public"]["Enums"]["alert_mode"]
          _orange_pct: number
          _orange_rem: number
          _status: Database["public"]["Enums"]["cliche_status"]
          _yellow_pct: number
          _yellow_rem: number
        }
        Returns: string
      }
      create_company: { Args: { _name: string }; Returns: string }
      fmt_int: { Args: { _n: number }; Returns: string }
      has_company_role: {
        Args: {
          _company: string
          _roles: Database["public"]["Enums"]["app_role"][]
        }
        Returns: boolean
      }
      is_company_member: { Args: { _company: string }; Returns: boolean }
      production_daily: {
        Args: { _company_id: string; _days?: number }
        Returns: {
          day: string
          meters: number
        }[]
      }
      register_production: {
        Args: {
          _company_id: string
          _items: Json
          _job_id: string
          _machine_id: string
          _meters: number
          _notes?: string
          _production_date: string
        }
        Returns: string
      }
      replace_cliche: {
        Args: {
          _cliche_id: string
          _date?: string
          _life_meters?: number
          _notes?: string
          _reason: string
        }
        Returns: string
      }
      retire_cliche: {
        Args: {
          _cliche_id: string
          _date?: string
          _notes?: string
          _reason: string
        }
        Returns: undefined
      }
      void_production: {
        Args: { _production_id: string; _reason: string }
        Returns: undefined
      }
    }
    Enums: {
      alert_mode: "percent" | "remaining"
      app_role: "owner" | "admin" | "operator" | "viewer"
      cliche_status: "active" | "retired"
      production_status: "valid" | "voided"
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
      alert_mode: ["percent", "remaining"],
      app_role: ["owner", "admin", "operator", "viewer"],
      cliche_status: ["active", "retired"],
      production_status: ["valid", "voided"],
    },
  },
} as const
