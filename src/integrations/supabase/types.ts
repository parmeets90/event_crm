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
      activity_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          organization_id: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          organization_id: string
          summary: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          organization_id?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      branches: {
        Row: {
          address: string | null
          city: string | null
          created_at: string
          id: string
          is_head_office: boolean
          name: string
          organization_id: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          created_at?: string
          id?: string
          is_head_office?: boolean
          name: string
          organization_id: string
          phone?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          created_at?: string
          id?: string
          is_head_office?: boolean
          name?: string
          organization_id?: string
          phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "branches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_items: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          description: string | null
          gst_rate: number
          id: string
          is_active: boolean
          name: string
          organization_id: string
          sac_code: string | null
          unit: string
          unit_cost: number
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          gst_rate?: number
          id?: string
          is_active?: boolean
          name: string
          organization_id: string
          sac_code?: string | null
          unit?: string
          unit_cost?: number
          unit_price?: number
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          gst_rate?: number
          id?: string
          is_active?: boolean
          name?: string
          organization_id?: string
          sac_code?: string | null
          unit?: string
          unit_cost?: number
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalog_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_package_items: {
        Row: {
          catalog_item_id: string
          id: string
          organization_id: string
          package_id: string
          quantity: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          catalog_item_id: string
          id?: string
          organization_id: string
          package_id: string
          quantity?: number
          sort_order?: number
        }
        Update: {
          catalog_item_id?: string
          id?: string
          organization_id?: string
          package_id?: string
          quantity?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "catalog_package_items_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalog_package_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalog_package_items_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "catalog_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_packages: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          name: string
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalog_packages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          billing_address: string | null
          category: string | null
          client_number: number
          client_type: string
          company_name: string | null
          created_at: string
          created_by: string | null
          email: string | null
          full_name: string
          gstin: string | null
          id: string
          is_vip: boolean
          notes: string | null
          organization_id: string
          pan: string | null
          phone: string | null
          tags: string[]
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          billing_address?: string | null
          category?: string | null
          client_number: number
          client_type?: string
          company_name?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          full_name: string
          gstin?: string | null
          id?: string
          is_vip?: boolean
          notes?: string | null
          organization_id: string
          pan?: string | null
          phone?: string | null
          tags?: string[]
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          billing_address?: string | null
          category?: string | null
          client_number?: number
          client_type?: string
          company_name?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          full_name?: string
          gstin?: string | null
          id?: string
          is_vip?: boolean
          notes?: string | null
          organization_id?: string
          pan?: string | null
          phone?: string | null
          tags?: string[]
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          agreement_amount: number
          client_name: string
          contract_number: number
          created_at: string
          created_by: string | null
          event_date: string | null
          event_id: string
          event_name: string
          id: string
          issue_date: string
          organization_id: string
          provider_name: string
          scope: string
          signature_reference: string | null
          signed_by: string | null
          signed_on: string | null
          status: string
          terms: string
          title: string
          updated_at: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          agreement_amount?: number
          client_name?: string
          contract_number?: number
          created_at?: string
          created_by?: string | null
          event_date?: string | null
          event_id: string
          event_name?: string
          id?: string
          issue_date?: string
          organization_id: string
          provider_name?: string
          scope?: string
          signature_reference?: string | null
          signed_by?: string | null
          signed_on?: string | null
          status?: string
          terms?: string
          title?: string
          updated_at?: string
          venue?: string | null
        }
        Update: {
          agreement_amount?: number
          client_name?: string
          contract_number?: number
          created_at?: string
          created_by?: string | null
          event_date?: string | null
          event_id?: string
          event_name?: string
          id?: string
          issue_date?: string
          organization_id?: string
          provider_name?: string
          scope?: string
          signature_reference?: string | null
          signed_by?: string | null
          signed_on?: string | null
          status?: string
          terms?: string
          title?: string
          updated_at?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contracts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          category: string
          client_id: string | null
          created_at: string
          event_id: string | null
          file_name: string
          file_path: string
          id: string
          mime_type: string | null
          notes: string | null
          organization_id: string
          size_bytes: number
          title: string
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          client_id?: string | null
          created_at?: string
          event_id?: string | null
          file_name: string
          file_path: string
          id?: string
          mime_type?: string | null
          notes?: string | null
          organization_id: string
          size_bytes?: number
          title: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          category?: string
          client_id?: string | null
          created_at?: string
          event_id?: string | null
          file_name?: string
          file_path?: string
          id?: string
          mime_type?: string | null
          notes?: string | null
          organization_id?: string
          size_bytes?: number
          title?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_checklist_items: {
        Row: {
          created_at: string
          done_at: string | null
          event_id: string
          id: string
          organization_id: string
          phase: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done_at?: string | null
          event_id: string
          id?: string
          organization_id: string
          phase: string
          sort_order?: number
          title: string
        }
        Update: {
          created_at?: string
          done_at?: string | null
          event_id?: string
          id?: string
          organization_id?: string
          phase?: string
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_checklist_items_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_checklist_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      event_functions: {
        Row: {
          budget: number
          created_at: string
          end_time: string | null
          event_id: string
          function_date: string
          guest_count: number | null
          id: string
          name: string
          notes: string | null
          organization_id: string
          start_time: string | null
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          budget?: number
          created_at?: string
          end_time?: string | null
          event_id: string
          function_date: string
          guest_count?: number | null
          id?: string
          name: string
          notes?: string | null
          organization_id: string
          start_time?: string | null
          venue?: string | null
        }
        Update: {
          budget?: number
          created_at?: string
          end_time?: string | null
          event_id?: string
          function_date?: string
          guest_count?: number | null
          id?: string
          name?: string
          notes?: string | null
          organization_id?: string
          start_time?: string | null
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_functions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_functions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      event_guests: {
        Row: {
          accommodation: string | null
          checked_in_at: string | null
          created_at: string
          dietary: string | null
          email: string | null
          event_id: string
          full_name: string
          guest_group: string | null
          id: string
          notes: string | null
          organization_id: string
          party_size: number
          phone: string | null
          rsvp: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accommodation?: string | null
          checked_in_at?: string | null
          created_at?: string
          dietary?: string | null
          email?: string | null
          event_id: string
          full_name: string
          guest_group?: string | null
          id?: string
          notes?: string | null
          organization_id: string
          party_size?: number
          phone?: string | null
          rsvp?: string
          updated_at?: string
        }
        Update: {
          accommodation?: string | null
          checked_in_at?: string | null
          created_at?: string
          dietary?: string | null
          email?: string | null
          event_id?: string
          full_name?: string
          guest_group?: string | null
          id?: string
          notes?: string | null
          organization_id?: string
          party_size?: number
          phone?: string | null
          rsvp?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_guests_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_guests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      event_milestones: {
        Row: {
          completed_at: string | null
          created_at: string
          due_date: string
          event_id: string
          id: string
          organization_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          due_date: string
          event_id: string
          id?: string
          organization_id: string
          title: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          due_date?: string
          event_id?: string
          id?: string
          organization_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_milestones_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_milestones_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          actual_expenses: number
          branch_id: string | null
          budget: number
          category: string | null
          client_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          end_date: string
          estimated_expenses: number
          estimated_revenue: number
          event_number: number
          guest_count: number | null
          id: string
          lead_id: string | null
          location: string | null
          manager_id: string | null
          name: string
          organization_id: string
          start_date: string
          status: Database["public"]["Enums"]["event_status"]
          updated_at: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          actual_expenses?: number
          branch_id?: string | null
          budget?: number
          category?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date: string
          estimated_expenses?: number
          estimated_revenue?: number
          event_number: number
          guest_count?: number | null
          id?: string
          lead_id?: string | null
          location?: string | null
          manager_id?: string | null
          name: string
          organization_id: string
          start_date: string
          status?: Database["public"]["Enums"]["event_status"]
          updated_at?: string
          venue?: string | null
        }
        Update: {
          actual_expenses?: number
          branch_id?: string | null
          budget?: number
          category?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string
          estimated_expenses?: number
          estimated_revenue?: number
          event_number?: number
          guest_count?: number | null
          id?: string
          lead_id?: string | null
          location?: string | null
          manager_id?: string | null
          name?: string
          organization_id?: string
          start_date?: string
          status?: Database["public"]["Enums"]["event_status"]
          updated_at?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          description: string
          event_id: string
          expense_date: string
          id: string
          is_paid: boolean
          notes: string | null
          organization_id: string
          recorded_by: string | null
          reference: string | null
          supplier: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category?: string
          created_at?: string
          description: string
          event_id: string
          expense_date: string
          id?: string
          is_paid?: boolean
          notes?: string | null
          organization_id: string
          recorded_by?: string | null
          reference?: string | null
          supplier?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          description?: string
          event_id?: string
          expense_date?: string
          id?: string
          is_paid?: boolean
          notes?: string | null
          organization_id?: string
          recorded_by?: string | null
          reference?: string | null
          supplier?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          category: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          notes: string | null
          organization_id: string
          quantity: number
          sku: string | null
          unit: string
          updated_at: string
          warehouse_id: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          organization_id: string
          quantity?: number
          sku?: string | null
          unit?: string
          updated_at?: string
          warehouse_id?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          organization_id?: string
          quantity?: number
          sku?: string | null
          unit?: string
          updated_at?: string
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_reservations: {
        Row: {
          created_at: string
          end_date: string
          event_id: string
          id: string
          item_id: string
          notes: string | null
          organization_id: string
          quantity: number
          start_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date: string
          event_id: string
          id?: string
          item_id: string
          notes?: string | null
          organization_id: string
          quantity: number
          start_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string
          event_id?: string
          id?: string
          item_id?: string
          notes?: string | null
          organization_id?: string
          quantity?: number
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_reservations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_reservations_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_reservations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          created_at: string
          email: string
          id: string
          invited_by: string
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          invited_by: string
          organization_id: string
          role?: Database["public"]["Enums"]["org_role"]
          status?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          invited_by?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          description: string
          discount_percent: number
          gst_rate: number
          id: string
          invoice_id: string
          organization_id: string
          quantity: number
          sac_code: string | null
          sort_order: number
          unit_cost: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          description: string
          discount_percent?: number
          gst_rate?: number
          id?: string
          invoice_id: string
          organization_id: string
          quantity?: number
          sac_code?: string | null
          sort_order?: number
          unit_cost?: number
          unit_price?: number
        }
        Update: {
          description?: string
          discount_percent?: number
          gst_rate?: number
          id?: string
          invoice_id?: string
          organization_id?: string
          quantity?: number
          sac_code?: string | null
          sort_order?: number
          unit_cost?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          cgst: number
          client_id: string | null
          created_at: string
          created_by: string | null
          discount_amount: number
          due_date: string | null
          event_id: string | null
          id: string
          igst: number
          internal_cost: number
          invoice_number: number
          issue_date: string
          notes: string | null
          organization_id: string
          place_of_supply: string | null
          quotation_id: string | null
          sgst: number
          status: string
          subtotal: number
          taxable_amount: number
          terms: string | null
          title: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cgst?: number
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          discount_amount?: number
          due_date?: string | null
          event_id?: string | null
          id?: string
          igst?: number
          internal_cost?: number
          invoice_number?: number
          issue_date?: string
          notes?: string | null
          organization_id: string
          place_of_supply?: string | null
          quotation_id?: string | null
          sgst?: number
          status?: string
          subtotal?: number
          taxable_amount?: number
          terms?: string | null
          title: string
          total?: number
          updated_at?: string
        }
        Update: {
          cgst?: number
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          discount_amount?: number
          due_date?: string | null
          event_id?: string | null
          id?: string
          igst?: number
          internal_cost?: number
          invoice_number?: number
          issue_date?: string
          notes?: string | null
          organization_id?: string
          place_of_supply?: string | null
          quotation_id?: string | null
          sgst?: number
          status?: string
          subtotal?: number
          taxable_amount?: number
          terms?: string | null
          title?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_activities: {
        Row: {
          actor_id: string | null
          body: string
          created_at: string
          id: string
          kind: string
          lead_id: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body: string
          created_at?: string
          id?: string
          kind?: string
          lead_id: string
          organization_id: string
        }
        Update: {
          actor_id?: string | null
          body?: string
          created_at?: string
          id?: string
          kind?: string
          lead_id?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_activities_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_activities_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          assigned_to: string | null
          budget_max: number | null
          budget_min: number | null
          client_id: string | null
          company_name: string | null
          contact_name: string
          created_at: string
          created_by: string | null
          email: string | null
          event_category: string | null
          event_date: string | null
          event_location: string | null
          event_title: string | null
          guest_count: number | null
          id: string
          lead_number: number
          lost_reason: string | null
          next_follow_up_at: string | null
          organization_id: string
          phone: string | null
          priority: Database["public"]["Enums"]["lead_priority"]
          requirements: string | null
          source: string
          stage: Database["public"]["Enums"]["lead_stage"]
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          budget_max?: number | null
          budget_min?: number | null
          client_id?: string | null
          company_name?: string | null
          contact_name: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          event_category?: string | null
          event_date?: string | null
          event_location?: string | null
          event_title?: string | null
          guest_count?: number | null
          id?: string
          lead_number: number
          lost_reason?: string | null
          next_follow_up_at?: string | null
          organization_id: string
          phone?: string | null
          priority?: Database["public"]["Enums"]["lead_priority"]
          requirements?: string | null
          source?: string
          stage?: Database["public"]["Enums"]["lead_stage"]
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          assigned_to?: string | null
          budget_max?: number | null
          budget_min?: number | null
          client_id?: string | null
          company_name?: string | null
          contact_name?: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          event_category?: string | null
          event_date?: string | null
          event_location?: string | null
          event_title?: string | null
          guest_count?: number | null
          id?: string
          lead_number?: number
          lost_reason?: string | null
          next_follow_up_at?: string | null
          organization_id?: string
          phone?: string | null
          priority?: Database["public"]["Enums"]["lead_priority"]
          requirements?: string | null
          source?: string
          stage?: Database["public"]["Enums"]["lead_stage"]
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      maintenance_records: {
        Row: {
          cost: number
          created_at: string
          expected_back: string | null
          id: string
          issue: string
          item_id: string
          notes: string | null
          organization_id: string
          quantity: number
          recorded_by: string | null
          repairer: string | null
          returned_on: string | null
          sent_on: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cost?: number
          created_at?: string
          expected_back?: string | null
          id?: string
          issue: string
          item_id: string
          notes?: string | null
          organization_id: string
          quantity: number
          recorded_by?: string | null
          repairer?: string | null
          returned_on?: string | null
          sent_on?: string
          status?: string
          updated_at?: string
        }
        Update: {
          cost?: number
          created_at?: string
          expected_back?: string | null
          id?: string
          issue?: string
          item_id?: string
          notes?: string | null
          organization_id?: string
          quantity?: number
          recorded_by?: string | null
          repairer?: string | null
          returned_on?: string | null
          sent_on?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_records_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          branch_id: string | null
          created_at: string
          id: string
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          id?: string
          organization_id: string
          role?: Database["public"]["Enums"]["org_role"]
          status?: string
          user_id: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "om_branch_fk"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_settings: {
        Row: {
          brand_color: string | null
          currency: string
          enabled_modules: string[]
          financial_year_start_month: number
          gst_registered: boolean
          gstin: string | null
          invoice_prefix: string
          onboarding_completed: boolean
          organization_id: string
          quotation_prefix: string
          state_code: string | null
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_color?: string | null
          currency?: string
          enabled_modules?: string[]
          financial_year_start_month?: number
          gst_registered?: boolean
          gstin?: string | null
          invoice_prefix?: string
          onboarding_completed?: boolean
          organization_id: string
          quotation_prefix?: string
          state_code?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          brand_color?: string | null
          currency?: string
          enabled_modules?: string[]
          financial_year_start_month?: number
          gst_registered?: boolean
          gstin?: string | null
          invoice_prefix?: string
          onboarding_completed?: boolean
          organization_id?: string
          quotation_prefix?: string
          state_code?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          address_line: string | null
          business_category: string
          city: string | null
          country: string
          created_at: string
          created_by: string
          email: string | null
          id: string
          logo_path: string | null
          name: string
          phone: string | null
          postal_code: string | null
          state: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address_line?: string | null
          business_category?: string
          city?: string | null
          country?: string
          created_at?: string
          created_by: string
          email?: string | null
          id?: string
          logo_path?: string | null
          name: string
          phone?: string | null
          postal_code?: string | null
          state?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          address_line?: string | null
          business_category?: string
          city?: string | null
          country?: string
          created_at?: string
          created_by?: string
          email?: string | null
          id?: string
          logo_path?: string | null
          name?: string
          phone?: string | null
          postal_code?: string | null
          state?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      payment_milestones: {
        Row: {
          amount: number
          created_at: string
          due_date: string
          event_id: string
          id: string
          organization_id: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          due_date: string
          event_id: string
          id?: string
          organization_id: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          due_date?: string
          event_id?: string
          id?: string
          organization_id?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_milestones_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_milestones_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          event_id: string
          id: string
          invoice_id: string | null
          method: string
          milestone_id: string | null
          notes: string | null
          organization_id: string
          payment_date: string
          payment_number: number
          recorded_by: string | null
          reference: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          event_id: string
          id?: string
          invoice_id?: string | null
          method?: string
          milestone_id?: string | null
          notes?: string | null
          organization_id: string
          payment_date?: string
          payment_number?: number
          recorded_by?: string | null
          reference?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          event_id?: string
          id?: string
          invoice_id?: string | null
          method?: string
          milestone_id?: string | null
          notes?: string | null
          organization_id?: string
          payment_date?: string
          payment_number?: number
          recorded_by?: string | null
          reference?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "payment_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          action: string
          module: string
        }
        ComputedFields: never
        Insert: {
          action: string
          module: string
        }
        Update: {
          action?: string
          module?: string
        }
        Relationships: []
      }
      portal_links: {
        Row: {
          created_at: string
          created_by: string | null
          event_id: string
          expires_at: string | null
          id: string
          kind: string
          label: string | null
          last_viewed_at: string | null
          organization_id: string
          revoked_at: string | null
          token: string
          vendor_booking_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          event_id: string
          expires_at?: string | null
          id?: string
          kind: string
          label?: string | null
          last_viewed_at?: string | null
          organization_id: string
          revoked_at?: string | null
          token?: string
          vendor_booking_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          event_id?: string
          expires_at?: string | null
          id?: string
          kind?: string
          label?: string | null
          last_viewed_at?: string | null
          organization_id?: string
          revoked_at?: string | null
          token?: string
          vendor_booking_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portal_links_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portal_links_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portal_links_vendor_booking_id_fkey"
            columns: ["vendor_booking_id"]
            isOneToOne: false
            referencedRelation: "vendor_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      quotation_items: {
        Row: {
          description: string
          discount_percent: number
          gst_rate: number
          id: string
          is_optional: boolean
          organization_id: string
          quantity: number
          quotation_id: string
          sac_code: string | null
          sort_order: number
          unit_cost: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          description: string
          discount_percent?: number
          gst_rate?: number
          id?: string
          is_optional?: boolean
          organization_id: string
          quantity?: number
          quotation_id: string
          sac_code?: string | null
          sort_order?: number
          unit_cost?: number
          unit_price?: number
        }
        Update: {
          description?: string
          discount_percent?: number
          gst_rate?: number
          id?: string
          is_optional?: boolean
          organization_id?: string
          quantity?: number
          quotation_id?: string
          sac_code?: string | null
          sort_order?: number
          unit_cost?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotation_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_items_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
        ]
      }
      quotations: {
        Row: {
          advance_percent: number
          cgst: number
          client_id: string | null
          created_at: string
          created_by: string | null
          discount_amount: number
          event_id: string | null
          id: string
          igst: number
          internal_cost: number
          issue_date: string
          lead_id: string | null
          notes: string | null
          organization_id: string
          place_of_supply: string | null
          quotation_number: number
          responded_at: string | null
          sgst: number
          status: string
          subtotal: number
          taxable_amount: number
          terms: string | null
          title: string
          total: number
          updated_at: string
          valid_until: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          advance_percent?: number
          cgst?: number
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          discount_amount?: number
          event_id?: string | null
          id?: string
          igst?: number
          internal_cost?: number
          issue_date?: string
          lead_id?: string | null
          notes?: string | null
          organization_id: string
          place_of_supply?: string | null
          quotation_number?: number
          responded_at?: string | null
          sgst?: number
          status?: string
          subtotal?: number
          taxable_amount?: number
          terms?: string | null
          title: string
          total?: number
          updated_at?: string
          valid_until?: string | null
          version?: number
        }
        Update: {
          advance_percent?: number
          cgst?: number
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          discount_amount?: number
          event_id?: string | null
          id?: string
          igst?: number
          internal_cost?: number
          issue_date?: string
          lead_id?: string | null
          notes?: string | null
          organization_id?: string
          place_of_supply?: string | null
          quotation_number?: number
          responded_at?: string | null
          sgst?: number
          status?: string
          subtotal?: number
          taxable_amount?: number
          terms?: string | null
          title?: string
          total?: number
          updated_at?: string
          valid_until?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          action: string
          module: string
          organization_id: string | null
          role: Database["public"]["Enums"]["org_role"]
        }
        ComputedFields: never
        Insert: {
          action: string
          module: string
          organization_id?: string | null
          role: Database["public"]["Enums"]["org_role"]
        }
        Update: {
          action?: string
          module?: string
          organization_id?: string | null
          role?: Database["public"]["Enums"]["org_role"]
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      run_of_show_items: {
        Row: {
          created_at: string
          cue_date: string
          cue_time: string
          duration_min: number | null
          event_id: string
          function_id: string | null
          id: string
          is_done: boolean
          notes: string | null
          organization_id: string
          owner_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cue_date: string
          cue_time: string
          duration_min?: number | null
          event_id: string
          function_id?: string | null
          id?: string
          is_done?: boolean
          notes?: string | null
          organization_id: string
          owner_id?: string | null
          title: string
        }
        Update: {
          created_at?: string
          cue_date?: string
          cue_time?: string
          duration_min?: number | null
          event_id?: string
          function_id?: string | null
          id?: string
          is_done?: boolean
          notes?: string | null
          organization_id?: string
          owner_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "run_of_show_items_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "run_of_show_items_function_id_fkey"
            columns: ["function_id"]
            isOneToOne: false
            referencedRelation: "event_functions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "run_of_show_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "run_of_show_items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_assignments: {
        Row: {
          amount: number
          created_at: string
          end_date: string
          event_id: string
          id: string
          notes: string | null
          organization_id: string
          role: string
          staff_id: string
          start_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          end_date: string
          event_id: string
          id?: string
          notes?: string | null
          organization_id: string
          role: string
          staff_id: string
          start_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          end_date?: string
          event_id?: string
          id?: string
          notes?: string | null
          organization_id?: string
          role?: string
          staff_id?: string
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_assignments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_assignments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_assignments_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_members: {
        Row: {
          created_at: string
          day_rate: number
          designation: string | null
          email: string | null
          employment_type: string
          full_name: string
          id: string
          is_active: boolean
          notes: string | null
          organization_id: string
          phone: string | null
          skills: string[]
          team: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_rate?: number
          designation?: string | null
          email?: string | null
          employment_type?: string
          full_name: string
          id?: string
          is_active?: boolean
          notes?: string | null
          organization_id: string
          phone?: string | null
          skills?: string[]
          team?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_rate?: number
          designation?: string | null
          email?: string | null
          employment_type?: string
          full_name?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          organization_id?: string
          phone?: string | null
          skills?: string[]
          team?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_shifts: {
        Row: {
          attendance: string
          check_in: string | null
          check_out: string | null
          created_at: string
          end_time: string
          event_id: string | null
          id: string
          notes: string | null
          organization_id: string
          role: string | null
          shift_date: string
          staff_id: string
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendance?: string
          check_in?: string | null
          check_out?: string | null
          created_at?: string
          end_time: string
          event_id?: string | null
          id?: string
          notes?: string | null
          organization_id: string
          role?: string | null
          shift_date: string
          staff_id: string
          start_time: string
          updated_at?: string
        }
        Update: {
          attendance?: string
          check_in?: string | null
          check_out?: string | null
          created_at?: string
          end_time?: string
          event_id?: string | null
          id?: string
          notes?: string | null
          organization_id?: string
          role?: string | null
          shift_date?: string
          staff_id?: string
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_shifts_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_shifts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_shifts_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          created_at: string
          from_warehouse_id: string | null
          id: string
          item_id: string
          kind: string
          movement_date: string
          notes: string | null
          organization_id: string
          quantity: number
          reason: string | null
          recorded_by: string | null
          to_warehouse_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_warehouse_id?: string | null
          id?: string
          item_id: string
          kind: string
          movement_date?: string
          notes?: string | null
          organization_id: string
          quantity: number
          reason?: string | null
          recorded_by?: string | null
          to_warehouse_id?: string | null
        }
        Update: {
          created_at?: string
          from_warehouse_id?: string | null
          id?: string
          item_id?: string
          kind?: string
          movement_date?: string
          notes?: string | null
          organization_id?: string
          quantity?: number
          reason?: string | null
          recorded_by?: string | null
          to_warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_from_warehouse_id_fkey"
            columns: ["from_warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_to_warehouse_id_fkey"
            columns: ["to_warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          features: string[]
          id: string
          max_users: number | null
          name: string
          price_monthly: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          features?: string[]
          id: string
          max_users?: number | null
          name: string
          price_monthly?: number
          sort_order?: number
        }
        Update: {
          features?: string[]
          id?: string
          max_users?: number | null
          name?: string
          price_monthly?: number
          sort_order?: number
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          current_period_end: string | null
          organization_id: string
          plan_id: string
          status: string
          trial_ends_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          current_period_end?: string | null
          organization_id: string
          plan_id?: string
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          current_period_end?: string | null
          organization_id?: string
          plan_id?: string
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      task_dependencies: {
        Row: {
          created_at: string
          depends_on_id: string
          organization_id: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          depends_on_id: string
          organization_id: string
          task_id: string
        }
        Update: {
          created_at?: string
          depends_on_id?: string
          organization_id?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_dependencies_depends_on_id_fkey"
            columns: ["depends_on_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_dependencies_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_dependencies_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_templates: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          items: NonNullable<Json>
          name: string
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          items?: NonNullable<Json>
          name: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          items?: NonNullable<Json>
          name?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_to: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          event_id: string | null
          function_id: string | null
          id: string
          lead_id: string | null
          organization_id: string
          priority: Database["public"]["Enums"]["lead_priority"]
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          event_id?: string | null
          function_id?: string | null
          id?: string
          lead_id?: string | null
          organization_id: string
          priority?: Database["public"]["Enums"]["lead_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          event_id?: string | null
          function_id?: string | null
          id?: string
          lead_id?: string | null
          organization_id?: string
          priority?: Database["public"]["Enums"]["lead_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_function_id_fkey"
            columns: ["function_id"]
            isOneToOne: false
            referencedRelation: "event_functions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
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
      vendor_bookings: {
        Row: {
          amount: number
          created_at: string
          end_date: string | null
          event_id: string
          id: string
          notes: string | null
          organization_id: string
          service: string
          start_date: string | null
          status: string
          updated_at: string
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          end_date?: string | null
          event_id: string
          id?: string
          notes?: string | null
          organization_id: string
          service: string
          start_date?: string | null
          status?: string
          updated_at?: string
          vendor_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          end_date?: string | null
          event_id?: string
          id?: string
          notes?: string | null
          organization_id?: string
          service?: string
          start_date?: string | null
          status?: string
          updated_at?: string
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_bookings_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_bookings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendor_bookings_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      vendors: {
        Row: {
          category: string
          city: string | null
          contact_person: string | null
          created_at: string
          email: string | null
          gstin: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          organization_id: string
          phone: string | null
          rating: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          city?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          gstin?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          organization_id: string
          phone?: string | null
          rating?: number | null
          updated_at?: string
        }
        Update: {
          category?: string
          city?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          gstin?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          organization_id?: string
          phone?: string | null
          rating?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendors_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_bookings: {
        Row: {
          amount: number
          created_at: string
          end_date: string
          event_id: string
          id: string
          notes: string | null
          organization_id: string
          space: string
          start_date: string
          status: string
          updated_at: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          end_date: string
          event_id: string
          id?: string
          notes?: string | null
          organization_id: string
          space: string
          start_date: string
          status?: string
          updated_at?: string
          venue_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          end_date?: string
          event_id?: string
          id?: string
          notes?: string | null
          organization_id?: string
          space?: string
          start_date?: string
          status?: string
          updated_at?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "venue_bookings_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venue_bookings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venue_bookings_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venues: {
        Row: {
          address: string | null
          capacity: number | null
          city: string | null
          contact_person: string | null
          created_at: string
          email: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          organization_id: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          capacity?: number | null
          city?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          organization_id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          capacity?: number | null
          city?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          organization_id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "venues_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      warehouses: {
        Row: {
          address: string | null
          city: string | null
          created_at: string
          id: string
          name: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          created_at?: string
          id?: string
          name: string
          organization_id: string
        }
        Update: {
          address?: string | null
          city?: string | null
          created_at?: string
          id?: string
          name?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "warehouses_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invitation: { Args: { _invitation: string }; Returns: string }
      convert_lead: {
        Args: { _client?: string; _create_event: boolean; _lead: string }
        Returns: string
      }
      create_organization: {
        Args: { _category: string; _name: string }
        Returns: string
      }
      get_portal: { Args: { _token: string }; Returns: Json }
      has_org_permission: {
        Args: { _action: string; _module: string; _org: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      invoice_from_quotation: { Args: { _quotation: string }; Returns: string }
      is_org_member: { Args: { _org: string }; Returns: boolean }
      new_quotation_version: { Args: { _id: string }; Returns: string }
      org_role_of: {
        Args: { _org: string }
        Returns: Database["public"]["Enums"]["org_role"]
      }
      recalc_invoice: { Args: { _invoice: string }; Returns: undefined }
      recalc_quotation: { Args: { _q: string }; Returns: undefined }
      save_catalog_package: {
        Args: {
          _description: string
          _id: string
          _items: Json
          _name: string
          _organization_id: string
        }
        Returns: string
      }
      save_invoice: {
        Args: { _header: Json; _id: string; _items: Json }
        Returns: string
      }
      save_quotation: {
        Args: { _header: Json; _id: string; _items: Json }
        Returns: string
      }
    }
    Enums: {
      app_role: "super_admin"
      event_status:
        | "draft"
        | "planning"
        | "awaiting_approval"
        | "confirmed"
        | "in_preparation"
        | "ready"
        | "in_progress"
        | "completed"
        | "on_hold"
        | "cancelled"
        | "archived"
      lead_priority: "low" | "medium" | "high" | "urgent"
      lead_stage:
        | "new"
        | "contacted"
        | "qualified"
        | "consultation"
        | "proposal_prep"
        | "proposal_sent"
        | "negotiation"
        | "won"
        | "lost"
        | "on_hold"
      org_role:
        | "owner"
        | "admin"
        | "branch_manager"
        | "event_manager"
        | "sales_manager"
        | "sales_executive"
        | "accountant"
        | "inventory_manager"
        | "vendor_manager"
        | "hr_manager"
        | "coordinator"
        | "staff"
      task_status:
        | "todo"
        | "in_progress"
        | "under_review"
        | "blocked"
        | "completed"
        | "cancelled"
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
      app_role: ["super_admin"],
      event_status: [
        "draft",
        "planning",
        "awaiting_approval",
        "confirmed",
        "in_preparation",
        "ready",
        "in_progress",
        "completed",
        "on_hold",
        "cancelled",
        "archived",
      ],
      lead_priority: ["low", "medium", "high", "urgent"],
      lead_stage: [
        "new",
        "contacted",
        "qualified",
        "consultation",
        "proposal_prep",
        "proposal_sent",
        "negotiation",
        "won",
        "lost",
        "on_hold",
      ],
      org_role: [
        "owner",
        "admin",
        "branch_manager",
        "event_manager",
        "sales_manager",
        "sales_executive",
        "accountant",
        "inventory_manager",
        "vendor_manager",
        "hr_manager",
        "coordinator",
        "staff",
      ],
      task_status: [
        "todo",
        "in_progress",
        "under_review",
        "blocked",
        "completed",
        "cancelled",
      ],
    },
  },
} as const
