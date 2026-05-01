resource "aws_db_subnet_group" "db_group" {
    name       = "main_db_query"
    subnet_ids = var.subnet_ids
}


resource "aws_rds_cluster" "aurora" {
    cluster_identifier      = "tinyurl-cluster"
    engine                  = "aurora-postgresql"
    database_name           = "tinyurldb"
    master_username         = "myuser"
    master_password         = "Bunny$01"
    db_subnet_group_name    =  aws_db_subnet_group.db_group.name
    skip_final_snapshot     =  true
}

resource "aws_rds_cluster_instance" "instances" {
  count              = 3 # 1 Primary, 2 Replica
  identifier         = "tinyurl-node-${count.index}"
  cluster_identifier = aws_rds_cluster.aurora.id
  instance_class     = "db.t3.medium"
  engine             = aws_rds_cluster.aurora.engine
}