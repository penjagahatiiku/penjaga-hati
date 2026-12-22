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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_activity_log: {
        Row: {
          action: string
          admin_id: string
          changes: Json | null
          created_at: string | null
          id: string
          ip_address: string | null
          new_values: Json | null
          old_values: Json | null
          resource_id: string | null
          resource_type: string | null
          user_agent: string | null
        }
        Insert: {
          action: string
          admin_id: string
          changes?: Json | null
          created_at?: string | null
          id?: string
          ip_address?: string | null
          new_values?: Json | null
          old_values?: Json | null
          resource_id?: string | null
          resource_type?: string | null
          user_agent?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          changes?: Json | null
          created_at?: string | null
          id?: string
          ip_address?: string | null
          new_values?: Json | null
          old_values?: Json | null
          resource_id?: string | null
          resource_type?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_activity_log_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_settings: {
        Row: {
          api_key: string
          base_url: string
          id: string
          is_enabled: boolean
          model: string
          provider_name: string | null
          singleton: boolean
          system_prompt: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          api_key: string
          base_url: string
          id?: string
          is_enabled?: boolean
          model?: string
          provider_name?: string | null
          singleton?: boolean
          system_prompt?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          api_key?: string
          base_url?: string
          id?: string
          is_enabled?: boolean
          model?: string
          provider_name?: string | null
          singleton?: boolean
          system_prompt?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      attendances: {
        Row: {
          check_in_time: string | null
          check_out_time: string | null
          created_at: string | null
          gps_location: Json | null
          id: string
          mitra_id: string | null
          notes: string | null
          order_id: string | null
          photo_url: string | null
          status: string | null
        }
        Insert: {
          check_in_time?: string | null
          check_out_time?: string | null
          created_at?: string | null
          gps_location?: Json | null
          id?: string
          mitra_id?: string | null
          notes?: string | null
          order_id?: string | null
          photo_url?: string | null
          status?: string | null
        }
        Update: {
          check_in_time?: string | null
          check_out_time?: string | null
          created_at?: string | null
          gps_location?: Json | null
          id?: string
          mitra_id?: string | null
          notes?: string | null
          order_id?: string | null
          photo_url?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendances_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "mitras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendances_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "v_mitra_performance"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendances_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendances_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_mitra_active_orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      bank_accounts: {
        Row: {
          account_holder_name: string
          account_name: string
          account_number: string
          bank_name: string
          created_at: string | null
          id: string
          is_active: boolean | null
          is_default: boolean | null
          swift_code: string | null
          updated_at: string | null
          usage_type: string | null
        }
        Insert: {
          account_holder_name: string
          account_name: string
          account_number: string
          bank_name: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          swift_code?: string | null
          updated_at?: string | null
          usage_type?: string | null
        }
        Update: {
          account_holder_name?: string
          account_name?: string
          account_number?: string
          bank_name?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          swift_code?: string | null
          updated_at?: string | null
          usage_type?: string | null
        }
        Relationships: []
      }
      hospitals: {
        Row: {
          address: string | null
          city: string | null
          id: string
          latitude: number | null
          longitude: number | null
          name: string
        }
        Insert: {
          address?: string | null
          city?: string | null
          id?: string
          name: string
          latitude?: number | null
          longitude?: number | null
        }
        Update: {
          address?: string | null
          city?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
        }
        Relationships: []
      }
      mitra_availability_schedule: {
        Row: {
          day_of_week: number
          end_time: string
          id: string
          is_available: boolean | null
          mitra_id: string
          start_time: string
        }
        Insert: {
          day_of_week: number
          end_time: string
          id?: string
          is_available?: boolean | null
          mitra_id: string
          start_time: string
        }
        Update: {
          day_of_week?: number
          end_time?: string
          id?: string
          is_available?: boolean | null
          mitra_id?: string
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "mitra_availability_schedule_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "mitras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mitra_availability_schedule_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "v_mitra_performance"
            referencedColumns: ["id"]
          },
        ]
      }
      mitra_documents: {
        Row: {
          document_type: string
          expires_at: string | null
          file_url: string
          id: string
          mitra_id: string
          rejection_reason: string | null
          uploaded_at: string | null
          verification_status: string | null
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          document_type: string
          expires_at?: string | null
          file_url: string
          id?: string
          mitra_id: string
          rejection_reason?: string | null
          uploaded_at?: string | null
          verification_status?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          document_type?: string
          expires_at?: string | null
          file_url?: string
          id?: string
          mitra_id?: string
          rejection_reason?: string | null
          uploaded_at?: string | null
          verification_status?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mitra_documents_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "mitras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mitra_documents_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "v_mitra_performance"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mitra_documents_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      mitra_withdrawals: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          bank_account_name: string
          bank_account_number: string
          bank_name: string
          completed_at: string | null
          created_at: string | null
          id: string
          mitra_id: string
          rejection_reason: string | null
          requested_at: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          bank_account_name: string
          bank_account_number: string
          bank_name: string
          completed_at?: string | null
          created_at?: string | null
          id?: string
          mitra_id: string
          rejection_reason?: string | null
          requested_at?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          bank_account_name?: string
          bank_account_number?: string
          bank_name?: string
          completed_at?: string | null
          created_at?: string | null
          id?: string
          mitra_id?: string
          rejection_reason?: string | null
          requested_at?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mitra_withdrawals_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mitra_withdrawals_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "mitras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mitra_withdrawals_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "v_mitra_performance"
            referencedColumns: ["id"]
          },
        ]
      }
      mitras: {
        Row: {
          average_rating: number | null
          balance: number
          bank_account_name: string | null
          bank_account_number: string | null
          bank_name: string | null
          bio: string | null
          certifications: Json | null
          experience: string | null
          gender: string | null
          id: string
          is_available: boolean | null
          is_verified: boolean | null
          rating: number | null
          specializations: string[] | null
          total_orders_completed: number | null
          user_id: string | null
          latitude: number | null
          location_updated_at: string | null
          longitude: number | null
        }
        Insert: {
          average_rating?: number | null
          balance?: number
          bank_account_name?: string | null
          bank_account_number?: string | null
          bank_name?: string | null
          bio?: string | null
          certifications?: Json | null
          experience?: string | null
          gender?: string | null
          id?: string
          is_available?: boolean | null
          is_verified?: boolean | null
          rating?: number | null
          specializations?: string[] | null
          total_orders_completed?: number | null
          user_id?: string | null
          latitude?: number | null
          location_updated_at?: string | null
          longitude?: number | null
        }
        Update: {
          average_rating?: number | null
          balance?: number
          bank_account_name?: string | null
          bank_account_number?: string | null
          bank_name?: string | null
          bio?: string | null
          certifications?: Json | null
          experience?: string | null
          gender?: string | null
          id?: string
          is_available?: boolean | null
          is_verified?: boolean | null
          rating?: number | null
          specializations?: string[] | null
          total_orders_completed?: number | null
          user_id?: string | null
          latitude?: number | null
          location_updated_at?: string | null
          longitude?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "mitras_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      order_cancellations: {
        Row: {
          cancelled_at: string | null
          cancelled_by: string
          id: string
          order_id: string
          reason: string
          refund_amount: number | null
          refund_processed_at: string | null
          refund_status: string | null
        }
        Insert: {
          cancelled_at?: string | null
          cancelled_by: string
          id?: string
          order_id: string
          reason: string
          refund_amount?: number | null
          refund_processed_at?: string | null
          refund_status?: string | null
        }
        Update: {
          cancelled_at?: string | null
          cancelled_by?: string
          id?: string
          order_id?: string
          reason?: string
          refund_amount?: number | null
          refund_processed_at?: string | null
          refund_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_cancellations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_cancellations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "v_mitra_active_orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      order_messages: {
        Row: {
          created_at: string
          id: string
          message: string
          order_id: string
          read_at: string | null
          sender_id: string
          sender_role: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          order_id: string
          read_at?: string | null
          sender_id: string
          sender_role: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          order_id?: string
          read_at?: string | null
          sender_id?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_messages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_messages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_mitra_active_orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "order_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      order_photos: {
        Row: {
          created_at: string | null
          id: string
          mitra_id: string | null
          notes: string | null
          order_id: string | null
          photo_url: string | null
          step: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          mitra_id?: string | null
          notes?: string | null
          order_id?: string | null
          photo_url?: string | null
          step?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          mitra_id?: string | null
          notes?: string | null
          order_id?: string | null
          photo_url?: string | null
          step?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_photos_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "mitras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_photos_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "v_mitra_performance"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_photos_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_photos_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_mitra_active_orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      order_timeline: {
        Row: {
          created_at: string | null
          created_by: string | null
          details: Json | null
          event_type: string
          id: string
          order_id: string
          status_after: string | null
          status_before: string | null
          triggered_by: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          details?: Json | null
          event_type: string
          id?: string
          order_id: string
          status_after?: string | null
          status_before?: string | null
          triggered_by?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          details?: Json | null
          event_type?: string
          id?: string
          order_id?: string
          status_after?: string | null
          status_before?: string | null
          triggered_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_timeline_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_timeline_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_timeline_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_mitra_active_orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      orders: {
        Row: {
          actual_completion_time: string | null
          attendance_count: number | null
          commission_rate: number | null
          created_at: string | null
          current_step: string | null
          expected_completion_time: string | null
          hospital_id: string | null
          id: string
          mitra_earnings: number | null
          mitra_id: string | null
          order_notes: string | null
          order_number: string | null
          package_id: string | null
          patient_age: number | null
          patient_condition: string | null
          patient_gender: string | null
          patient_name: string | null
          photo_count: number | null
          rejection_reason: string | null
          start_datetime: string | null
          status: Database["public"]["Enums"]["order_status"] | null
          total_amount: number | null
          user_id: string | null
          auto_dispatch_attempts: number
          auto_dispatch_exhausted_at: string | null
        }
        Insert: {
          actual_completion_time?: string | null
          attendance_count?: number | null
          commission_rate?: number | null
          created_at?: string | null
          current_step?: string | null
          expected_completion_time?: string | null
          hospital_id?: string | null
          id?: string
          mitra_earnings?: number | null
          mitra_id?: string | null
          order_notes?: string | null
          order_number?: string | null
          package_id?: string | null
          patient_age?: number | null
          patient_condition?: string | null
          patient_gender?: string | null
          patient_name?: string | null
          photo_count?: number | null
          rejection_reason?: string | null
          start_datetime?: string | null
          status?: Database["public"]["Enums"]["order_status"] | null
          total_amount?: number | null
          user_id?: string | null
          auto_dispatch_attempts?: number
          auto_dispatch_exhausted_at?: string | null
        }
        Update: {
          actual_completion_time?: string | null
          attendance_count?: number | null
          commission_rate?: number | null
          created_at?: string | null
          current_step?: string | null
          expected_completion_time?: string | null
          hospital_id?: string | null
          id?: string
          mitra_earnings?: number | null
          mitra_id?: string | null
          order_notes?: string | null
          order_number?: string | null
          package_id?: string | null
          patient_age?: number | null
          patient_condition?: string | null
          patient_gender?: string | null
          patient_name?: string | null
          photo_count?: number | null
          rejection_reason?: string | null
          start_datetime?: string | null
          status?: Database["public"]["Enums"]["order_status"] | null
          total_amount?: number | null
          user_id?: string | null
          auto_dispatch_attempts?: number
          auto_dispatch_exhausted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_hospital_id_fkey"
            columns: ["hospital_id"]
            isOneToOne: false
            referencedRelation: "hospitals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "mitras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "v_mitra_performance"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "service_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "v_package_details"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number | null
          bank_account_name_from: string | null
          bank_name_from: string | null
          created_at: string | null
          id: string
          method: string | null
          order_id: string | null
          proof_of_transfer_url: string | null
          reference_number: string | null
          status: string | null
          verified_by: string | null
          verified_by_admin_id: string | null
        }
        Insert: {
          amount?: number | null
          bank_account_name_from?: string | null
          bank_name_from?: string | null
          created_at?: string | null
          id?: string
          method?: string | null
          order_id?: string | null
          proof_of_transfer_url?: string | null
          reference_number?: string | null
          status?: string | null
          verified_by?: string | null
          verified_by_admin_id?: string | null
        }
        Update: {
          amount?: number | null
          bank_account_name_from?: string | null
          bank_name_from?: string | null
          created_at?: string | null
          id?: string
          method?: string | null
          order_id?: string | null
          proof_of_transfer_url?: string | null
          reference_number?: string | null
          status?: string | null
          verified_by?: string | null
          verified_by_admin_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "v_mitra_active_orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "payments_verified_by_admin_id_fkey"
            columns: ["verified_by_admin_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          admin_response: string | null
          admin_response_at: string | null
          comment: string | null
          created_at: string | null
          id: string
          mitra_id: string | null
          order_id: string | null
          rating: number | null
          status: string | null
          user_id: string | null
        }
        Insert: {
          admin_response?: string | null
          admin_response_at?: string | null
          comment?: string | null
          created_at?: string | null
          id?: string
          mitra_id?: string | null
          order_id?: string | null
          rating?: number | null
          status?: string | null
          user_id?: string | null
        }
        Update: {
          admin_response?: string | null
          admin_response_at?: string | null
          comment?: string | null
          created_at?: string | null
          id?: string
          mitra_id?: string | null
          order_id?: string | null
          rating?: number | null
          status?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "mitras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "v_mitra_performance"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "v_mitra_active_orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      service_packages: {
        Row: {
          base_price: number | null
          color_hex: string | null
          description: string | null
          duration_hours: number | null
          duration_unit: string | null
          features: Json | null
          icon: string | null
          id: string
          is_active: boolean | null
          max_duration: number | null
          min_duration: number | null
          name: string | null
          price_per_hour: number | null
          price_per_unit: number | null
          tier: string | null
        }
        Insert: {
          base_price?: number | null
          color_hex?: string | null
          description?: string | null
          duration_hours?: number | null
          duration_unit?: string | null
          features?: Json | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          max_duration?: number | null
          min_duration?: number | null
          name?: string | null
          price_per_hour?: number | null
          price_per_unit?: number | null
          tier?: string | null
        }
        Update: {
          base_price?: number | null
          color_hex?: string | null
          description?: string | null
          duration_hours?: number | null
          duration_unit?: string | null
          features?: Json | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          max_duration?: number | null
          min_duration?: number | null
          name?: string | null
          price_per_hour?: number | null
          price_per_unit?: number | null
          tier?: string | null
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          category: string | null
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          setting_key: string
          setting_value: string
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          setting_key: string
          setting_value: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          setting_key?: string
          setting_value?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "system_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_favorites: {
        Row: {
          added_at: string | null
          id: string
          mitra_id: string
          notes: string | null
          user_id: string
        }
        Insert: {
          added_at?: string | null
          id?: string
          mitra_id: string
          notes?: string | null
          user_id: string
        }
        Update: {
          added_at?: string | null
          id?: string
          mitra_id?: string
          notes?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_favorites_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "mitras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_favorites_mitra_id_fkey"
            columns: ["mitra_id"]
            isOneToOne: false
            referencedRelation: "v_mitra_performance"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_preferences: {
        Row: {
          created_at: string | null
          id: string
          language: string | null
          notifications_email: boolean | null
          notifications_order_update: boolean | null
          notifications_payment: boolean | null
          notifications_review: boolean | null
          notifications_whatsapp: boolean | null
          preferred_payment_method: string | null
          theme_preference: string | null
          timezone: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          language?: string | null
          notifications_email?: boolean | null
          notifications_order_update?: boolean | null
          notifications_payment?: boolean | null
          notifications_review?: boolean | null
          notifications_whatsapp?: boolean | null
          preferred_payment_method?: string | null
          theme_preference?: string | null
          timezone?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          language?: string | null
          notifications_email?: boolean | null
          notifications_order_update?: boolean | null
          notifications_payment?: boolean | null
          notifications_review?: boolean | null
          notifications_whatsapp?: boolean | null
          preferred_payment_method?: string | null
          theme_preference?: string | null
          timezone?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          deleted_at: string | null
          email: string | null
          full_name: string
          id: string
          is_active: boolean | null
          phone: string | null
          role: Database["public"]["Enums"]["user_role"] | null
          security_token: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          deleted_at?: string | null
          email?: string | null
          full_name: string
          id: string
          is_active?: boolean | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          security_token?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          deleted_at?: string | null
          email?: string | null
          full_name?: string
          id?: string
          is_active?: boolean | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
          security_token?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      v_mitra_active_orders: {
        Row: {
          attendances_done: number | null
          created_at: string | null
          current_step: string | null
          hospital_id: string | null
          hospital_name: string | null
          order_id: string | null
          package_name: string | null
          package_price: number | null
          patient_name: string | null
          photos_submitted: number | null
          tier: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_hospital_id_fkey"
            columns: ["hospital_id"]
            isOneToOne: false
            referencedRelation: "hospitals"
            referencedColumns: ["id"]
          },
        ]
      }
      v_mitra_performance: {
        Row: {
          average_rating: number | null
          completed_orders: number | null
          full_name: string | null
          id: string | null
          is_available: boolean | null
          is_verified: boolean | null
          total_orders: number | null
          total_reviews: number | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mitras_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      v_owner_dashboard_stats: {
        Row: {
          active_mitras: number | null
          new_users_this_month: number | null
          orders_this_month: number | null
          revenue_this_month: number | null
          total_completed_orders: number | null
          total_revenue: number | null
          total_users: number | null
        }
        Relationships: []
      }
      v_package_details: {
        Row: {
          avg_revenue: number | null
          color_hex: string | null
          completed_orders: number | null
          description: string | null
          duration_hours: number | null
          duration_unit: string | null
          features: Json | null
          icon: string | null
          id: string | null
          max_duration: number | null
          min_duration: number | null
          name: string | null
          price_per_unit: number | null
          tier: string | null
          total_orders: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      complete_order_transaction: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      get_available_mitras: {
        Args: never
        Returns: {
          avatar_url: string
          average_rating: number
          bio: string
          experience: number
          full_name: string
          gender: string
          id: string
          is_verified: boolean
          specializations: string[]
          total_orders_completed: number
        }[]
      }
      is_order_participant: { Args: { p_order_id: string }; Returns: boolean }
      request_withdrawal_transaction: {
        Args: {
          p_amount: number
          p_bank_account_name: string
          p_bank_account_number: string
          p_bank_name: string
          p_mitra_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      order_status:
        | "pending_payment"
        | "verifying_payment"
        | "waiting_mitra"
        | "accepted_by_mitra"
        | "in_progress"
        | "completed"
        | "cancelled"
        | "rejected"
        | "accepted"
        | "in_transit"
        | "arrived"
        | "service_done"
      user_role: "user" | "mitra" | "admin" | "owner"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      order_status: [
        "pending_payment",
        "verifying_payment",
        "waiting_mitra",
        "accepted_by_mitra",
        "in_progress",
        "completed",
        "cancelled",
        "rejected",
        "accepted",
        "in_transit",
        "arrived",
        "service_done",
      ],
      user_role: ["user", "mitra", "admin", "owner"],
    },
  },
} as const
