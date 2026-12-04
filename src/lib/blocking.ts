import { prisma } from "./prisma";

/**
 * Returns true when either user has blocked the other. Used to stop all
 * communication in existing chats, not just to hide cards from the feed.
 */
export async function hasBlockBetween(
  userAId: string,
  userBId: string
): Promise<boolean> {
  if (userAId === userBId) return false;
  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: userAId, blockedId: userBId },
        { blockerId: userBId, blockedId: userAId },
      ],
    },
    select: { id: true },
  });
  return Boolean(block);
}
