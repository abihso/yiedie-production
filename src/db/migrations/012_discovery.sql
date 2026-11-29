CREATE TABLE "post_topics" (
	"post_id" uuid NOT NULL,
	"topic_slug" text NOT NULL,
	CONSTRAINT "post_topics_post_id_topic_slug_pk" PRIMARY KEY("post_id","topic_slug")
);

CREATE TABLE "topics" (
	"slug" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL
);

CREATE TABLE "user_interests" (
	"user_id" uuid NOT NULL,
	"topic_slug" text NOT NULL,
	CONSTRAINT "user_interests_user_id_topic_slug_pk" PRIMARY KEY("user_id","topic_slug")
);

ALTER TABLE "post_topics" ADD CONSTRAINT "post_topics_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "post_topics" ADD CONSTRAINT "post_topics_topic_slug_topics_slug_fk" FOREIGN KEY ("topic_slug") REFERENCES "topics"("slug") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "user_interests" ADD CONSTRAINT "user_interests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "user_interests" ADD CONSTRAINT "user_interests_topic_slug_topics_slug_fk" FOREIGN KEY ("topic_slug") REFERENCES "topics"("slug") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "post_topics_topic" ON "post_topics" USING btree ("topic_slug","post_id");

INSERT INTO topics (slug, title) VALUES
 ('relationships', 'Relationships'), ('marriage', 'Marriage'),
 ('business', 'Business'), ('career', 'Career'), ('law', 'Law'),
 ('wellbeing', 'Wellbeing'), ('parenting', 'Parenting'), ('education', 'Education')
ON CONFLICT (slug) DO NOTHING;
