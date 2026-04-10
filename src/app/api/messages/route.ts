import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase-server';

// Default user ID for unauthenticated usage
const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';

/**
 * GET /api/messages?projectId=xxx
 * Fetch messages for a specific conversation (project)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');

    if (!projectId) {
      return NextResponse.json(
        { error: 'projectId is required' },
        { status: 400 }
      );
    }

    const { data: messages, error } = await supabaseServer
      .from('ai_chat_messages')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching messages:', error);
      return NextResponse.json(
        { error: 'Failed to fetch messages' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      messages: (messages || []).map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: new Date(m.created_at).getTime(),
      })),
    });
  } catch (error) {
    console.error('Messages GET error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/messages
 * Add a new message to a conversation
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { projectId, role, content, messageId } = body;

    if (!projectId || !role || !content) {
      return NextResponse.json(
        { error: 'projectId, role, and content are required' },
        { status: 400 }
      );
    }

    // Insert message
    const { data: message, error } = await supabaseServer
      .from('ai_chat_messages')
      .insert({
        id: messageId || crypto.randomUUID(),
        user_id: DEFAULT_USER_ID,
        project_id: projectId,
        role,
        content,
      })
      .select()
      .single();

    if (error) {
      console.error('Error inserting message:', error);
      return NextResponse.json(
        { error: 'Failed to add message' },
        { status: 500 }
      );
    }

    // Update the project's updated_at timestamp
    await supabaseServer
      .from('projects')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', projectId);

    return NextResponse.json({
      id: message.id,
      role: message.role,
      content: message.content,
      timestamp: new Date(message.created_at).getTime(),
    });
  } catch (error) {
    console.error('Messages POST error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/messages?projectId=xxx
 * Delete all messages for a conversation (and the project itself)
 */
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');

    if (!projectId) {
      return NextResponse.json(
        { error: 'projectId is required' },
        { status: 400 }
      );
    }

    // Delete all messages for this project
    const { error: msgError } = await supabaseServer
      .from('ai_chat_messages')
      .delete()
      .eq('project_id', projectId);

    if (msgError) {
      console.error('Error deleting messages:', msgError);
      return NextResponse.json(
        { error: 'Failed to delete messages' },
        { status: 500 }
      );
    }

    // Delete the project entry
    const { error: projError } = await supabaseServer
      .from('projects')
      .delete()
      .eq('id', projectId);

    if (projError) {
      console.error('Error deleting project:', projError);
      return NextResponse.json(
        { error: 'Failed to delete conversation' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Messages DELETE error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
