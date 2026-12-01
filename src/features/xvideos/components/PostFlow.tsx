"use client";

// Around Copy & Mark Posted for a video: the clip's download, and the reason asked on Reject. There is no Undo: a
// posted video's file is renamed on the share. Posting stays by hand; nothing is sent.

import React, { useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from "@mui/material";
import type { XvClip } from "../data/xVideosData";

/** The clip's file as a download: the API answers it as an attachment (the demo's own files need nothing added) */
const downloadHref = (src: string) => (src.includes("/xvideos/clips/") ? `${src}?download=1` : src);

/** Starts saving the clip's file, as filed, without leaving the page */
export function downloadClip(clip: { src: string; fileName: string }) {
  const a = document.createElement("a");
  a.href = downloadHref(clip.src);
  a.download = clip.fileName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

const REASONS = ["Same clip already posted", "Not news", "Poor video or sound", "Wrong district"];

/** Reject asks why (a chip or typed), like the X desk */
export function RejectClipDialog({ clip, onClose, onReject }: { clip: XvClip | null; onClose: () => void; onReject: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  const close = () => {
    setReason("");
    onClose();
  };
  return (
    <Dialog open={!!clip} onClose={close} maxWidth="xs" fullWidth aria-labelledby="xv-reject-title" slotProps={{ paper: { sx: { borderRadius: "14px", backgroundImage: "none" } } }}>
      <DialogTitle id="xv-reject-title" sx={{ fontSize: "1rem", fontWeight: 700, pb: 0.5 }}>
        Reject this clip?
      </DialogTitle>
      <DialogContent>
        <Typography sx={{ fontSize: "0.8125rem", color: "text.secondary", mb: 1.5, overflowWrap: "anywhere" }}>{clip?.fileName} moves to Rejected. Restore puts it back.</Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mb: 1.5 }}>
          {REASONS.map((r) => (
            <Box key={r} component="button" type="button" aria-pressed={reason === r} onClick={() => setReason(r)} sx={{ px: 1.25, py: 0.5, borderRadius: "16px", border: "1px solid", borderColor: reason === r ? "text.primary" : "divider", backgroundColor: reason === r ? "#ECEEF0" : "background.paper", font: "inherit", fontSize: "0.75rem", fontWeight: 600, cursor: "pointer", color: "text.primary" }}>
              {r}
            </Box>
          ))}
        </Box>
        <TextField label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} size="small" fullWidth />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={close} sx={{ textTransform: "none", color: "text.primary" }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={() => {
            onReject(reason.trim() || "No reason given");
            setReason("");
          }}
          sx={{ textTransform: "none", fontWeight: 700, borderRadius: "8px", boxShadow: "none" }}
        >
          Reject
        </Button>
      </DialogActions>
    </Dialog>
  );
}
