"use client";

// What Copy & Mark Posted did, said above the video (no popup): saving, then the headline copied and the video
// downloading, or why the post was refused. X is offered only once the backend has taken the post.

import React from "react";
import { Alert, Box, Button } from "@mui/material";
import { ExternalLink } from "lucide-react";

export interface XvPostState {
  /** The clipboard took the text (false: the browser blocked it) */
  copied: boolean;
  /** The post as it was copied */
  text: string;
  state: "saving" | "posted" | "failed";
  why?: string;
}

const alertSx = { width: "100%", maxWidth: 820, borderRadius: "8px", fontSize: "0.8125rem" } as const;
const linkSx = { minHeight: 28, minWidth: 0, px: 1, textTransform: "none", fontWeight: 700, fontSize: "0.75rem", whiteSpace: "nowrap" } as const;

interface Props {
  /** This visit's Copy & Mark Posted, or null when none was pressed */
  status: XvPostState | null;
  /** The clip is in Posted */
  posted: boolean;
  onCopyAgain: () => void;
  onDownloadAgain: () => void;
  /** For a clip posted before this visit */
  onCopyPosted: () => void;
}

export default function PostStatus({ status, posted, onCopyAgain, onDownloadAgain, onCopyPosted }: Props) {
  if (status?.state === "saving") {
    return (
      <Alert severity="info" role="status" sx={alertSx}>
        Saving… <b>Do not post on X yet.</b> The video downloads once it is marked posted.
      </Alert>
    );
  }
  if (status?.state === "failed") {
    return (
      <Alert severity="error" sx={alertSx}>
        <b>Do not post this on X yet.</b> {status.why} Check the Posted tab first: someone may have posted this clip already. The video was not downloaded.
      </Alert>
    );
  }
  if (!posted) return null;
  // Posted before this visit, or by someone else: nothing was copied or downloaded here, and Open X is not offered
  if (!status) {
    return (
      <Alert severity="success" sx={alertSx}>
        <b>This clip is already posted.</b> Do not post it again.
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 0.5, ml: -1 }}>
          <Button size="small" color="inherit" onClick={onDownloadAgain} sx={linkSx}>
            Download video
          </Button>
          <Button size="small" color="inherit" onClick={onCopyPosted} sx={linkSx}>
            Copy posted text
          </Button>
        </Box>
      </Alert>
    );
  }
  return (
    <Alert severity={status.copied ? "success" : "warning"} role="status" sx={alertSx}>
      <b>Marked posted.</b> {status.copied ? "Headline copied." : "The browser blocked the clipboard: press Copy again."} The video download has started.
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 0.5, ml: -1 }}>
        <Button size="small" color="inherit" onClick={onCopyAgain} sx={linkSx}>
          Copy again
        </Button>
        <Button size="small" color="inherit" onClick={onDownloadAgain} sx={linkSx}>
          Download again
        </Button>
        <Button size="small" color="inherit" component="a" href="https://x.com/compose/post" target="_blank" rel="noopener noreferrer" endIcon={<ExternalLink size={12} />} sx={linkSx}>
          Open X
        </Button>
      </Box>
    </Alert>
  );
}
