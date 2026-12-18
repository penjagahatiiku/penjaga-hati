-- Event timeline untuk reschedule oleh user.
ALTER TABLE public.order_timeline
  DROP CONSTRAINT IF EXISTS order_timeline_event_type_check;

ALTER TABLE public.order_timeline
  ADD CONSTRAINT order_timeline_event_type_check CHECK (
    event_type::text = ANY ((ARRAY[
      'created','payment_pending','payment_verified','payment_rejected',
      'mitra_assigned','mitra_accepted','mitra_rejected','in_transit','arrived',
      'in_progress','completed','cancelled','reviewed','rescheduled'
    ]::character varying[])::text[])
  );
