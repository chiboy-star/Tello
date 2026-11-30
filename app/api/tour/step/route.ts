import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: profile, error } = await supabase
      .from('profiles')
      .select('tour_step')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      // Graceful fallback if column is not yet migrated
      if (error.code === '42703' || error.code === 'PGRST204' || error.message?.includes('tour_step')) {
        return NextResponse.json({ tourStep: 0, localOnly: true });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ tourStep: profile?.tour_step ?? 0 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const step = typeof body.step === 'number' ? body.step : 0;

    const { error: updateError } = await supabase
      .from('profiles')
      .update({ tour_step: step })
      .eq('id', user.id);

    if (updateError) {
      // Graceful fallback if column is not yet migrated in remote Supabase
      if (updateError.code === '42703' || updateError.code === 'PGRST204' || updateError.message?.includes('tour_step')) {
        return NextResponse.json({ success: true, localOnly: true });
      }
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, step });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
