import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase-server';

// Default user ID for unauthenticated usage
const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';

/**
 * GET /api/conversations
 * Fetch all conversations (projects with their messages)
 */
export async function GET() {
  try {
    // Fetch all projects for the default user
    const { data: projects, error: projectsError } = await supabaseServer
      .from('projects')
      .select('*')
      .eq('user_id', DEFAULT_USER_ID)
      .order('updated_at', { ascending: false });

    if (projectsError) {
      console.error('Error fetching projects:', projectsError);
      return NextResponse.json(
        { error: 'Failed to fetch conversations' },
        { status: 500 }
      );
    }

    if (!projects || projects.length === 0) {
      return NextResponse.json({ conversations: [] });
    }

    // Fetch all messages for these projects
    const projectIds = projects.map((p) => p.id);

    const { data: messages, error: messagesError } = await supabaseServer
      .from('ai_chat_messages')
      .select('*')
      .in('project_id', projectIds)
      .order('created_at', { ascending: true });

    if (messagesError) {
      console.error('Error fetching messages:', messagesError);
      return NextResponse.json(
        { error: 'Failed to fetch messages' },
        { status: 500 }
      );
    }

    // Group messages by project_id
    const messagesByProject: Record<string, typeof messages> = {};
    for (const msg of messages || []) {
      if (!messagesByProject[msg.project_id]) {
        messagesByProject[msg.project_id] = [];
      }
      messagesByProject[msg.project_id].push(msg);
    }

    // Build conversations
    const conversations = projects.map((project) => {
      const projectMessages = messagesByProject[project.id] || [];

      // Generate title from first user message
      const firstUserMsg = projectMessages.find((m) => m.role === 'user');
      const title = firstUserMsg
        ? firstUserMsg.content.slice(0, 40) + (firstUserMsg.content.length > 40 ? '...' : '')
        : project.name || 'محادثة جديدة';

      return {
        id: project.id,
        title,
        messages: projectMessages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          timestamp: new Date(m.created_at).getTime(),
        })),
        createdAt: new Date(project.created_at).getTime(),
        updatedAt: new Date(project.updated_at).getTime(),
      };
    });

    return NextResponse.json({ conversations });
  } catch (error) {
    console.error('Conversations GET error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/conversations
 * Create a new conversation (project entry)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { title, id } = body;

    // Use client-provided ID or generate one
    const projectId = id || crypto.randomUUID();

    // Create project entry
    const { data: project, error } = await supabaseServer
      .from('projects')
      .insert({
        id: projectId,
        user_id: DEFAULT_USER_ID,
        name: title || 'محادثة جديدة',
        description: '',
        template: 'node',
        status: 'active',
        is_public: false,
        is_deployed: false,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating project:', error);
      return NextResponse.json(
        { error: 'Failed to create conversation' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      id: project.id,
      title: project.name,
      messages: [],
      createdAt: new Date(project.created_at).getTime(),
      updatedAt: new Date(project.updated_at).getTime(),
    });
  } catch (error) {
    console.error('Conversations POST error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
