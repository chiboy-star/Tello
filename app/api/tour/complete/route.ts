import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { error: updateError } = await supabase
      .from('profiles')
      .update({ tour_seen_at: new Date().toISOString() })
      .eq('id', user.id);

    if (updateError) {
      // Graceful fallback if column is not yet migrated in remote Supabase
      if (updateError.code === '42703' || updateError.code === 'PGRST204' || updateError.message?.includes('tour_seen_at')) {
        return NextResponse.json({ success: true, localOnly: true });
      }
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
