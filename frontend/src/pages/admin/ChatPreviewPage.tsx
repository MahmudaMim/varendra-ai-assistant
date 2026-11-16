import { ExternalLink, MessageSquare } from "lucide-react";

import { ChatPage } from "@/pages/ChatPage";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/** Live preview of the public assistant using the real RAG backend. */
export function ChatPreviewPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-charcoal-900">Chat Preview</h1>
          <p className="text-sm text-charcoal-700/70">
            Test the assistant exactly as visitors see it — answers come from your
            uploaded knowledge base.
          </p>
        </div>
        <a href="/" target="_blank" rel="noreferrer">
          <Button variant="outline" size="sm">
            <ExternalLink className="h-4 w-4" />
            Open public site
          </Button>
        </a>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-mist-200 bg-mist-50">
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageSquare className="h-4 w-4 text-forest-700" />
            Visitor experience
          </CardTitle>
          <CardDescription>
            Real requests to POST /api/chat — no mocked responses.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="h-[75vh] overflow-y-auto bg-mist-100">
            <ChatPage embedded />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
