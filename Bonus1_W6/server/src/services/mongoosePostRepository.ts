import type { PostRecord } from '../../../shared/postContract';
import { PostModel } from '../models/Post';
import type { NewPostRecord, PostRepository } from './postService';

type LeanPost = {
  _id: { toString(): string } | string;
  authorUid: string;
  clientRequestId: string;
  requestHash: string;
  caption: string;
  mediaUrl?: string | null;
  createdAt: Date | string;
};

function serialize(document: LeanPost): PostRecord & { requestHash: string } {
  return {
    _id: String(document._id),
    authorUid: document.authorUid,
    clientRequestId: document.clientRequestId,
    caption: document.caption,
    mediaUrl: document.mediaUrl ?? null,
    createdAt: new Date(document.createdAt).toISOString(),
    requestHash: document.requestHash,
  };
}

export const mongoosePostRepository: PostRepository = {
  async findByRequest(authorUid, clientRequestId) {
    const document = await PostModel.findOne({ authorUid, clientRequestId }).lean().exec();
    return document ? serialize(document as unknown as LeanPost) : null;
  },

  async create(input: NewPostRecord) {
    const document = await PostModel.create(input);
    const { requestHash: _requestHash, ...post } = serialize(document.toObject() as unknown as LeanPost);
    return post;
  },

  async findLatest(limit) {
    const documents = await PostModel.find().sort({ createdAt: -1 }).limit(limit).lean().exec();
    return documents.map((document) => {
      const { requestHash: _requestHash, ...post } = serialize(document as unknown as LeanPost);
      return post;
    });
  },
};
