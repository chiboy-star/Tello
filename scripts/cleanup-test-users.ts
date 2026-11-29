import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function main() {
  const args = process.argv.slice(2);
  const isConfirm = args.includes('--confirm');
  const patternIndex = args.indexOf('--pattern');
  const targetPattern = patternIndex !== -1 ? args[patternIndex + 1] : null;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Missing SUPABASE credentials in .env.local');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log('=== Test User Cleanup Audit ===');
  console.log(`Connected to: ${supabaseUrl}`);

  // Fetch all users with pagination
  const allUsers: any[] = [];
  let page = 1;
  const perPage = 1000;

  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) {
      console.error('Error fetching users:', error);
      process.exit(1);
    }
    allUsers.push(...(data?.users || []));
    if (!data?.users || data.users.length < perPage) break;
    page++;
  }

  console.log(`Total users found: ${allUsers.length}`);

  // Group by email pattern
  const patternStats: Record<string, { count: number; userIds: string[] }> = {};
  for (const u of allUsers) {
    const email = u.email || '';
    let pat = 'other';
    if (email.endsWith('@example.com')) pat = '@example.com';
    else if (email.endsWith('@tallo.app')) pat = '@tallo.app';
    else if (email.endsWith('@gmail.com')) pat = '@gmail.com';
    else if (email.endsWith('@pau.edu.ng')) pat = '@pau.edu.ng';
    else if (email.includes('@')) pat = `@${email.split('@')[1]}`;

    if (!patternStats[pat]) {
      patternStats[pat] = { count: 0, userIds: [] };
    }
    patternStats[pat].count++;
    patternStats[pat].userIds.push(u.id);
  }

  // Count items and entries per pattern
  const summary: any[] = [];
  for (const [pat, stat] of Object.entries(patternStats)) {
    // Count items and entries for these user IDs
    let itemCount = 0;
    let entryCount = 0;

    // Chunk user IDs to avoid postgres in() limit
    const chunkSize = 200;
    for (let i = 0; i < stat.userIds.length; i += chunkSize) {
      const chunk = stat.userIds.slice(i, i + chunkSize);
      const { count: items } = await supabase
        .from('items')
        .select('*', { count: 'exact', head: true })
        .in('user_id', chunk);
      const { count: entries } = await supabase
        .from('entries')
        .select('*', { count: 'exact', head: true })
        .in('user_id', chunk);

      itemCount += items || 0;
      entryCount += entries || 0;
    }

    summary.push({
      pattern: pat,
      users: stat.count,
      items: itemCount,
      entries: entryCount,
    });
  }

  console.table(summary);

  // Safety checks
  const PROTECTED_PATTERNS = ['@gmail.com', '@pau.edu.ng', '@tallo.app'];

  if (!isConfirm || !targetPattern) {
    console.log('\n[DRY RUN MODE]');
    console.log('No deletion performed. Defaults to dry-run.');
    console.log('To execute deletion, both --pattern @example.com and --confirm must be passed.');
    if (targetPattern) {
      const targetStat = patternStats[targetPattern];
      const countToDelete = targetStat ? targetStat.count : 0;
      console.log(`Would delete: ${countToDelete} users matching pattern "${targetPattern}".`);
    }
    return;
  }

  if (targetPattern !== '@example.com') {
    console.error(`\n[ABORTED] Only --pattern @example.com is permitted for automated cleanup. Received: "${targetPattern}"`);
    process.exit(1);
  }

  if (PROTECTED_PATTERNS.includes(targetPattern)) {
    console.error(`\n[FATAL] Safety guard triggered: Refusing to delete protected pattern "${targetPattern}".`);
    process.exit(1);
  }

  const targetStat = patternStats[targetPattern];
  if (!targetStat || targetStat.count === 0) {
    console.log(`No users found matching "${targetPattern}". Nothing to delete.`);
    return;
  }

  console.log(`\n[EXECUTION] Deleting ${targetStat.count} users matching "${targetPattern}"...`);
  // Note: Per user request, do NOT delete yet in Round 8d. We only run dry run.
}

main().catch(console.error);
