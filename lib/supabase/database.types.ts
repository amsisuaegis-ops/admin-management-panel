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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      classes: {
        Row: {
          id: string
          code: string
          name: string
          style_id: string | null
          term_id: string | null
          coach_name: string | null
          location: string | null
          capacity: number
          description: string | null
          status: string
          created_by: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          code: string
          name: string
          style_id?: string | null
          term_id?: string | null
          coach_name?: string | null
          location?: string | null
          capacity?: number
          description?: string | null
          status?: string
          created_by: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          code?: string
          name?: string
          style_id?: string | null
          term_id?: string | null
          coach_name?: string | null
          location?: string | null
          capacity?: number
          description?: string | null
          status?: string
          created_by?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classes_style_id_fkey"
            columns: ["style_id"]
            isOneToOne: false
            referencedRelation: "sports_styles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          }
        ]
      }
      class_sessions: {
        Row: {
          id: string
          class_id: string
          title: string
          starts_at: string
          ends_at: string
          status: string
          notes: string | null
          created_by: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          class_id: string
          title?: string
          starts_at: string
          ends_at: string
          status?: string
          notes?: string | null
          created_by: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          class_id?: string
          title?: string
          starts_at?: string
          ends_at?: string
          status?: string
          notes?: string | null
          created_by?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_sessions_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          }
        ]
      }
      training_programs: {
        Row: {
          id: string
          student_id: string
          style_id: string
          title: string
          description: string | null
          status: string
          starts_on: string | null
          ends_on: string | null
          created_by: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          student_id: string
          style_id: string
          title: string
          description?: string | null
          status?: string
          starts_on?: string | null
          ends_on?: string | null
          created_by: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          student_id?: string
          style_id?: string
          title?: string
          description?: string | null
          status?: string
          starts_on?: string | null
          ends_on?: string | null
          created_by?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_programs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_programs_style_id_fkey"
            columns: ["style_id"]
            isOneToOne: false
            referencedRelation: "sports_styles"
            referencedColumns: ["id"]
          }
        ]
      }
      training_exercises: {
        Row: {
          id: string
          program_id: string
          name: string
          instructions: string | null
          position: number
          sets_count: number
          reps_count: number | null
          duration_seconds: number | null
          rest_seconds: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          program_id: string
          name: string
          instructions?: string | null
          position?: number
          sets_count: number
          reps_count?: number | null
          duration_seconds?: number | null
          rest_seconds?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          program_id?: string
          name?: string
          instructions?: string | null
          position?: number
          sets_count?: number
          reps_count?: number | null
          duration_seconds?: number | null
          rest_seconds?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_exercises_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "training_programs"
            referencedColumns: ["id"]
          }
        ]
      }
      training_exercise_completions: {
        Row: {
          id: string
          student_id: string
          program_id: string
          exercise_id: string
          completed_on: string
          created_at: string
        }
        Insert: {
          id?: string
          student_id: string
          program_id: string
          exercise_id: string
          completed_on: string
          created_at?: string
        }
        Update: {
          id?: string
          student_id?: string
          program_id?: string
          exercise_id?: string
          completed_on?: string
          created_at?: string
        }
        Relationships: []
      }
      terms: {
        Row: {
          id: string
          code: string
          name: string
          description: string | null
          start_date: string
          end_date: string
          status: "draft" | "active" | "completed" | "archived"
          created_by: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          code: string
          name: string
          description?: string | null
          start_date: string
          end_date: string
          status?: "draft" | "active" | "completed" | "archived"
          created_by: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          code?: string
          name?: string
          description?: string | null
          start_date?: string
          end_date?: string
          status?: "draft" | "active" | "completed" | "archived"
          created_by?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      students: {
        Row: {
          id: string
          student_code: string
          auth_user_id: string | null
          first_name: string
          last_name: string
          phone: string
          email: string | null
          birth_date: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          status: "active" | "paused" | "graduated"
          notes: string | null
          created_by: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          student_code?: string
          auth_user_id?: string | null
          first_name: string
          last_name: string
          phone: string
          email?: string | null
          birth_date?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          status?: "active" | "paused" | "graduated"
          notes?: string | null
          created_by: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          student_code?: string
          auth_user_id?: string | null
          first_name?: string
          last_name?: string
          phone?: string
          email?: string | null
          birth_date?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          status?: "active" | "paused" | "graduated"
          notes?: string | null
          created_by?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      enrollment_requests: {
        Row: {
          id: string
          first_name: string
          last_name: string
          phone: string
          email: string | null
          preferred_style_id: string | null
          requested_class_id: string | null
          notes: string | null
          status: "pending" | "reviewing" | "accepted" | "rejected" | "converted"
          student_id: string | null
          created_by: string
          reviewed_by: string | null
          reviewed_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          first_name: string
          last_name: string
          phone: string
          email?: string | null
          preferred_style_id?: string | null
          requested_class_id?: string | null
          notes?: string | null
          status?: "pending" | "reviewing" | "accepted" | "rejected" | "converted"
          student_id?: string | null
          created_by: string
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          first_name?: string
          last_name?: string
          phone?: string
          email?: string | null
          preferred_style_id?: string | null
          requested_class_id?: string | null
          notes?: string | null
          status?: "pending" | "reviewing" | "accepted" | "rejected" | "converted"
          student_id?: string | null
          created_by?: string
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_requests_preferred_style_id_fkey"
            columns: ["preferred_style_id"]
            isOneToOne: false
            referencedRelation: "sports_styles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_requests_requested_class_id_fkey"
            columns: ["requested_class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          }
        ]
      }
      app_permissions: {
        Row: {
          created_at: string
          description: string
          id: string
          module: string
          permission_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          module: string
          permission_key: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          module?: string
          permission_key?: string
        }
        Relationships: []
      }
      app_role_permissions: {
        Row: {
          created_at: string
          permission_id: string
          role_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          permission_id: string
          role_id: string
        }
        Update: {
          created_at?: string
          permission_id?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "app_permissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "app_role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "app_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_roles: {
        Row: {
          code: string
          created_at: string
          description: string | null
          id: string
          is_system: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          id?: string
          is_system?: boolean
          name: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          is_system?: boolean
          name?: string
        }
        Relationships: []
      }
      app_user_roles: {
        Row: {
          granted_at: string
          granted_by: string | null
          role_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          granted_by?: string | null
          role_id: string
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          role_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_user_roles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "app_roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "app_user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          id: string
          metadata: NonNullable<Json>
          resource_id: string | null
          resource_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          resource_id?: string | null
          resource_type: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          resource_id?: string | null
          resource_type?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          is_active: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id: string
          is_active?: boolean
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          updated_at?: string
        }
        Relationships: []
      }

      finance_transactions: {
        Row: {
          id: string
          transaction_type: string
          title: string
          category: string
          amount_toman: number
          transaction_date: string
          payment_method: string
          reference_number: string | null
          description: string | null
          created_by: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          transaction_type: string
          title: string
          category: string
          amount_toman: number
          transaction_date?: string
          payment_method?: string
          reference_number?: string | null
          description?: string | null
          created_by: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          transaction_type?: string
          title?: string
          category?: string
          amount_toman?: number
          transaction_date?: string
          payment_method?: string
          reference_number?: string | null
          description?: string | null
          created_by?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_permission: {
        Args: { required_permission: string }
        Returns: boolean
      }
      finance_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          income_toman: number
          expense_toman: number
          transaction_count: number
        }[]
      }
      review_enrollment_request: {
        Args: { p_request_id: string; p_status: string }
        Returns: string
      }
      convert_enrollment_request: {
        Args: { p_request_id: string }
        Returns: string
      }
      set_training_exercise_completion: {
        Args: {
          p_exercise_id: string
          p_completed_on: string
          p_completed: boolean
          p_timezone: string
        }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
