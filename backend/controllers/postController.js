const Post = require("../models/Post");
const Journey = require("../models/Journey");
const { publicFilter, readable, locked } = require("./visibility");
const { saveMoment, existing, cleanup } = require("./media");

const createPost = async (req, res) => {
  const { title, content, journeyId, newJourneyName, privacy } = req.body;

  if (!title || !title.trim()) {
    return res.status(400).json({
      message: "Moment title is required.",
    });
  }

  if (!content || !content.trim()) {
    return res.status(400).json({
      message: "Moment content is required.",
    });
  }

  if (
    title.trim().length > 150 ||
    newJourneyName?.trim().length > 100 ||
    (journeyId && newJourneyName?.trim())
  ) {
    return res
      .status(400)
      .json({ message: "Check the title length and select only one journey." });
  }
  let journey = null;

  // =====================================================
  // EXISTING JOURNEY
  // =====================================================

  if (journeyId && journeyId !== "null" && journeyId !== "undefined") {
    journey = await Journey.findOne({
      _id: journeyId,
      owner: req.user,
    });

    if (!journey) {
      return res.status(404).json({
        message: "Journey not found or you do not own this journey.",
      });
    }
  }

  // =====================================================
  // NEW JOURNEY
  // =====================================================

  if (newJourneyName && newJourneyName.trim()) {
    journey = new Journey({
      title: newJourneyName.trim(),
      owner: req.user,
    });
  }

  // =====================================================
  // CREATE MOMENT
  // =====================================================

  const post = new Post({
    author: req.user,

    journey: journey ? journey._id : null,

    title: title.trim(),

    content: content.trim(),

    privacy: privacy || "public",

    isStandalone: !journey,

    ai: {
      tags: [],
      emotions: [],
      themes: [],
    },
  });

  await post.validate();
  await saveMoment(post, req, journey?.isNew ? journey : null);
  const populatedPost = await Post.findById(post._id)
    .populate("author", "username avatar")
    .populate("journey", "title owner");

  res.status(201).json({
    message: "Moment created successfully.",
    post: populatedPost,
  });
};

// =========================================================
// GET PUBLIC MOMENTS / FEED
// =========================================================

const getPosts = async (req, res) => {
  const posts = await Post.find(await publicFilter())
    .populate("author", "username avatar")
    .populate("journey", "title")
    .select(
      "-comments.text -comments.user -comments.parentComment -comments.createdAt -comments.updatedAt",
    )
    .sort({
      createdAt: -1,
      _id: -1,
    })
    .lean();

  const formattedPosts = posts.map(({ comments, ...post }) => ({
    ...post,

    likesCount: post.likes?.length || 0,

    commentsCount: comments?.length || 0,
  }));

  res.json(
    formattedPosts.map((post, i) => {
      if (req.user) return post;
      delete post.likes;
      if (i < 3) return post;
      return locked(post);
    }),
  );
};

// =========================================================
// GET SINGLE MOMENT
// =========================================================

const getSinglePost = async (req, res) => {
  const post = await Post.findOne(await readable(req, req.params.id))
    .populate("author", "username avatar bio")
    .populate("journey", "title description owner")
    .populate("comments.user", "username avatar")
    .lean();

  if (!post) {
    return res.status(404).json({
      message: "Moment not found.",
    });
  }

  // =====================================================
  // PRIVACY
  // =====================================================

  res.json({
    ...post,

    likesCount: post.likes?.length || 0,

    commentsCount: post.comments?.length || 0,
  });
};

// =========================================================
// GET MY MOMENTS
// =========================================================

const getMyPosts = async (req, res) => {
  const posts = await Post.find({
    author: req.user,
  })
    .populate("journey", "title")
    .select(
      "-comments.text -comments.user -comments.parentComment -comments.createdAt -comments.updatedAt",
    )
    .sort({
      createdAt: -1,
      _id: -1,
    })
    .lean();

  const formattedPosts = posts.map(({ comments, ...post }) => ({
    ...post,

    likesCount: post.likes?.length || 0,

    commentsCount: comments?.length || 0,
  }));

  res.json(formattedPosts);
};

// =========================================================
// UPDATE MOMENT
// =========================================================

const updatePost = async (req, res) => {
  const post = await Post.findOne({
    _id: req.params.id,
    author: req.user,
  });

  if (!post) {
    return res.status(404).json({
      message: "Moment not found or unauthorized.",
    });
  }

  // =========================================================
  // TITLE
  // =========================================================

  if (req.body.title !== undefined) {
    if (!req.body.title.trim()) {
      return res.status(400).json({
        message: "Moment title is required.",
      });
    }

    post.title = req.body.title.trim();
  }

  // =========================================================
  // CONTENT
  // =========================================================

  if (req.body.content !== undefined) {
    if (!req.body.content.trim()) {
      return res.status(400).json({
        message: "Moment content is required.",
      });
    }

    post.content = req.body.content.trim();
  }

  // =========================================================
  // PRIVACY
  // =========================================================

  if (req.body.privacy !== undefined) {
    post.privacy = req.body.privacy;
  }

  // =========================================================
  // JOURNEY
  // =========================================================

  if (req.body.journeyId !== undefined) {
    if (
      req.body.journeyId === null ||
      req.body.journeyId === "" ||
      req.body.journeyId === "null"
    ) {
      post.journey = null;
      post.isStandalone = true;
    } else {
      const journey = await Journey.findOne({
        _id: req.body.journeyId,
        owner: req.user,
      });

      if (!journey) {
        return res.status(404).json({
          message: "Journey not found.",
        });
      }

      post.journey = journey._id;
      post.isStandalone = false;
    }
  }

  // =========================================================
  // STAGE ATTACHMENTS AND COMMIT THE MOMENT
  // =========================================================

  await post.validate();
  await saveMoment(post, req);

  const updatedPost = await Post.findById(post._id)
    .populate("author", "username avatar")
    .populate("journey", "title");

  res.json({
    message: "Moment updated successfully.",
    post: updatedPost,
  });
};

// =========================================================
// DELETE MOMENT
// =========================================================

const deletePost = async (req, res) => {
  const post = await Post.findOne({
    _id: req.params.id,
    author: req.user,
  });

  if (!post) {
    return res.status(404).json({
      message: "Moment not found or unauthorized.",
    });
  }

  const mediaToDelete = existing(post);

  const result = await Post.deleteOne({
    _id: post._id,
    author: req.user,
    __v: post.__v,
  });
  if (!result.deletedCount)
    return res
      .status(409)
      .json({ message: "Moment changed. Refresh before deleting." });

  // Delete associated Cloudinary media
  await cleanup(mediaToDelete);

  res.json({
    message: "Moment deleted successfully.",
  });
};

// =========================================================
// LIKE / UNLIKE MOMENT
// =========================================================

const likePost = async (req, res) => {
  const filter = await readable(req, req.params.id);
  const removed = await Post.findOneAndUpdate(
    { ...filter, likes: req.user },
    { $pull: { likes: req.user } },
    { returnDocument: "after" },
  ).select("likes");
  const post =
    removed ||
    (await Post.findOneAndUpdate(
      filter,
      { $addToSet: { likes: req.user } },
      { returnDocument: "after" },
    ).select("likes"));
  if (!post) return res.status(404).json({ message: "Moment not found." });
  res.json({ liked: !removed, likesCount: post.likes.length });
};

// =========================================================
// ADD COMMENT
// =========================================================

const addComment = async (req, res) => {
  const { text, parentComment } = req.body;

  if (!text || !text.trim()) {
    return res.status(400).json({
      message: "Comment cannot be empty.",
    });
  }

  const post = await Post.findOne(await readable(req, req.params.id));

  if (!post) {
    return res.status(404).json({
      message: "Moment not found.",
    });
  }

  if (parentComment && !post.comments.id(parentComment)) {
    return res.status(400).json({ message: "Parent comment not found." });
  }
  post.comments.push({
    user: req.user,
    text: text.trim(),
    parentComment: parentComment || null,
  });

  await post.save();

  const newComment = post.comments.at(-1);
  await post.populate("comments.user", "username avatar");

  res.status(201).json({
    message: "Comment added successfully.",
    comment: newComment,
  });
};

// =========================================================
// GET COMMENTS
// =========================================================

const getComments = async (req, res) => {
  const post = await Post.findOne(await readable(req, req.params.id))
    .select("comments")
    .populate("comments.user", "username avatar")
    .lean();

  if (!post) {
    return res.status(404).json({
      message: "Moment not found.",
    });
  }

  res.json(post.comments || []);
};

// =========================================================
// DELETE COMMENT
// =========================================================

const deleteComment = async (req, res) => {
  const post = await Post.findOne(await readable(req, req.params.postId));

  if (!post) {
    return res.status(404).json({
      message: "Moment not found.",
    });
  }

  const comment = post.comments.id(req.params.commentId);

  if (!comment) {
    return res.status(404).json({
      message: "Comment not found.",
    });
  }

  if (String(comment.user) !== String(req.user)) {
    return res.status(403).json({
      message: "You can only delete your own comment.",
    });
  }

  comment.deleteOne();

  await post.save();

  res.json({
    message: "Comment deleted successfully.",
  });
};

// =========================================================
// EXPORTS
// =========================================================

module.exports = {
  createPost,
  getPosts,
  getSinglePost,
  updatePost,
  deletePost,
  getMyPosts,
  likePost,
  addComment,
  getComments,
  deleteComment,
};
